// Mobs: passive daytime animals, night slimes and wandering eyes, underground skeletons,
// the Underworld (fire imps with fireballs, hellbats, lava slimes, bone serpents) and
// biome mobs: Desert (scorpions, vultures, antlions, mummies), Snow (arctic foxes, penguins,
// ice slimes, wolves) and Jungle (frogs, parrots, jungle slimes, hornets).
// Behaviour comes from flags: ai = walker | slime | flyer | turret, move = hop | walk | bird
// for passive animals, night = only at night, projectile = a shot (synced like a mob).
// The room's Master Client (or you, in Solo) runs all mob AI and spawning and sends
// snapshots ~10x per second. Everyone else just draws the mobs smoothly.
// Fireballs are "mobs" too (projectile: 1), so they sync for free.
// Mini boss: the Bone Colossus (woken by pulling the sword out of a Sword Shrine's stone): a giant skeleton
// rising out of the floor. Phase 1: its skull can't be hurt; smash its two hands (slam, sweep, crush,
// double slam with shockwaves). Phase 2: the skull is exposed (bone rain, skull dive). Phase 3 (under half):
// the ribcage bursts open and fires bone shards everywhere. Phase is derived from what's left, so clients
// need nothing extra over the normal mob sync.
(function () {
  const TS = 16;
  // drops: [item, min, max, chance]
  const TYPES = {
    bunny:    { name: "Bunny",         w: 10, h: 9,  hp: 12, passive: 1, move: "hop", sprite: "bunny", drops: [["meat", 1, 1, 1]] },
    bird:     { name: "Bird",          w: 9,  h: 8,  hp: 6,  passive: 1, move: "bird", sprite: "bird",  drops: [["feather", 1, 2, 1]] },
    sheep:    { name: "Sheep",         w: 20, h: 14, hp: 30, passive: 1, move: "walk", amble: 25, run: 70, sprite: "sheep", drops: [["wool", 2, 3, 1], ["meat", 1, 2, 1]], kb: 0.6, stepUp: 1 },
    slime:    { name: "Slime",         w: 14, h: 11, hp: 22, dmg: 9,  hostile: 1, ai: "slime", night: 1, sprite: "slime", drops: [["gel", 1, 3, 1]], kb: 0.8 },
    eye:      { name: "Wandering Eye", w: 14, h: 12, hp: 28, dmg: 13, hostile: 1, fly: 1, ai: "flyer", speed: 140, night: 1, draw: "rot", sprite: "eye", drops: [["lens", 1, 1, 0.6]], light: 0.3 },
    skeleton: { name: "Skeleton",      w: 12, h: 28, hp: 45, dmg: 16, hostile: 1, ai: "walker", speed: 80, sight: 16, lunge: 1, sprite: "skeleton", kb: 0.7, stepUp: 1,
                drops: [["bone", 1, 3, 1], ["torch", 2, 4, 0.4], ["ironBar", 1, 2, 0.25], ["shieldCharm", 1, 1, 0.03], ["regenBand", 1, 1, 0.02]] },
    // ---- Underworld ----
    fireImp:  { name: "Fire Imp",      w: 12, h: 15, hp: 55, dmg: 14, hostile: 1, fly: 1, hell: 1, fireImmune: 1, burn: 1, draw: "flap", sprite: "fireImp", light: 0.45, kb: 0.6,
                drops: [["demonHorn", 1, 1, 0.5], ["hellstone", 2, 5, 0.4], ["healPotion", 1, 1, 0.08], ["obsidianSkull", 1, 1, 0.02]] },
    hellbat:  { name: "Hellbat",       w: 14, h: 10, hp: 32, dmg: 15, hostile: 1, fly: 1, hell: 1, fireImmune: 1, burn: 1, ai: "flyer", speed: 230, swoop: 1, draw: "flap", sprite: "hellbat", light: 0.25,
                drops: [["batWing", 1, 1, 0.7], ["hellstone", 1, 2, 0.25]] },
    lavaSlime:{ name: "Lava Slime",    w: 14, h: 11, hp: 48, dmg: 14, hostile: 1, hell: 1, fireImmune: 1, burn: 1, ai: "slime", jump: 1.15, sprite: "lavaSlime", light: 0.45, kb: 0.7,
                drops: [["magmaGel", 1, 3, 1], ["gel", 1, 2, 0.5]], leavesLava: 1 },
    boneSerpent: { name: "Bone Serpent", w: 14, h: 14, hp: 300, dmg: 20, hostile: 1, fly: 1, noclip: 1, hell: 1, fireImmune: 1, sprite: "serpentHead", kb: 0.15,
                drops: [["serpentScale", 2, 4, 1], ["bone", 5, 10, 1], ["hellstoneBar", 3, 6, 0.6], ["lavaCharm", 1, 1, 0.05]], segments: 10 },
    fireball: { name: "Fireball",      w: 8,  h: 8,  hp: 1,  dmg: 13, hostile: 1, fly: 1, hell: 1, fireImmune: 1, burn: 1, draw: "rot", sprite: "fireball", light: 0.6, projectile: 1, drops: [] },
    // ---- Desert ----
    scorpion: { name: "Scorpion",      w: 14, h: 9,  hp: 34, dmg: 12, hostile: 1, ai: "walker", speed: 95, sight: 14, lunge: 1, sprite: "scorpion", kb: 0.8,
                drops: [["stinger", 1, 1, 0.6]] },
    vulture:  { name: "Vulture",       w: 16, h: 10, hp: 30, dmg: 13, hostile: 1, fly: 1, ai: "flyer", speed: 170, swoop: 1, draw: "flap", sprite: "vulture",
                drops: [["feather", 1, 3, 1]] },
    antlion:  { name: "Antlion",       w: 14, h: 10, hp: 45, dmg: 10, hostile: 1, ai: "turret", shoots: "sandball", sprite: "antlion", kb: 0,
                drops: [["antlionMandible", 1, 1, 0.7], ["sand", 2, 5, 1]] },
    sandball: { name: "Sand Ball",     w: 7,  h: 7,  hp: 1,  dmg: 9,  hostile: 1, fly: 1, projectile: 1, grav: 420, draw: "rot", sprite: "sandball", drops: [] },
    mummy:    { name: "Mummy",         w: 12, h: 28, hp: 70, dmg: 18, hostile: 1, ai: "walker", speed: 58, sight: 18, night: 1, sprite: "mummy", kb: 0.5, stepUp: 1,
                drops: [["ancientCloth", 1, 2, 0.6], ["bone", 1, 2, 0.5]] },
    // ---- Snow ----
    arcticFox:{ name: "Arctic Fox",    w: 14, h: 9,  hp: 14, passive: 1, move: "walk", amble: 40, run: 115, sprite: "arcticFox", drops: [["fur", 1, 2, 1], ["meat", 1, 1, 0.6]] },
    penguin:  { name: "Penguin",       w: 9,  h: 12, hp: 12, passive: 1, move: "walk", amble: 14, run: 45, sprite: "penguin", drops: [["feather", 1, 1, 0.8]] },
    iceSlime: { name: "Ice Slime",     w: 14, h: 11, hp: 30, dmg: 11, hostile: 1, ai: "slime", sprite: "iceSlime", kb: 0.8,
                drops: [["gel", 1, 3, 1], ["frostCore", 1, 1, 0.3]] },
    wolf:     { name: "Wolf",          w: 18, h: 12, hp: 55, dmg: 17, hostile: 1, ai: "walker", speed: 150, sight: 22, lunge: 1, night: 1, sprite: "wolf", kb: 0.6, stepUp: 1,
                drops: [["fur", 1, 2, 1], ["meat", 1, 1, 0.5], ["frostCore", 1, 1, 0.1]] },
    // ---- Jungle ----
    frog:     { name: "Frog",          w: 9,  h: 7,  hp: 6,  passive: 1, move: "hop", sprite: "frog", drops: [["meat", 1, 1, 0.3]] },
    parrot:   { name: "Parrot",        w: 11, h: 9,  hp: 8,  passive: 1, move: "bird", sprite: "parrot", drops: [["feather", 1, 2, 1]] },
    jungleSlime:{ name: "Jungle Slime", w: 14, h: 11, hp: 36, dmg: 13, hostile: 1, ai: "slime", jump: 1.1, sprite: "jungleSlime", kb: 0.8,
                drops: [["gel", 2, 4, 1], ["vine", 1, 1, 0.25]] },
    hornet:   { name: "Hornet",        w: 13, h: 11, hp: 40, dmg: 15, hostile: 1, fly: 1, ai: "flyer", speed: 190, swoop: 1, shoots: "stingerShot", draw: "flap", sprite: "hornet",
                drops: [["stinger", 1, 1, 0.7]] },
    stingerShot:{ name: "Stinger",     w: 6,  h: 6,  hp: 1,  dmg: 10, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "stingerShot", drops: [] },
    // ---- mini boss (no drops yet) ----
    boneColossus: { name: "Bone Colossus", w: 44, h: 40, hp: 1500, dmg: 26, hostile: 1, fly: 1, noclip: 1, boss: 1, slowDeath: 1, sprite: "colossusSkull", light: 0.6, kb: 0, drops: [] },
    colossusHand: { name: "Colossus Hand", w: 28, h: 26, hp: 500, dmg: 24, hostile: 1, fly: 1, noclip: 1, boss: 1, sprite: "colossusHand", kb: 0.05, drops: [] },
    boneShard:  { name: "Bone Shard",    w: 6,  h: 6,  hp: 1,  dmg: 14, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "boneShard", drops: [] },
    shockwave:  { name: "Shockwave",     w: 16, h: 12, hp: 1,  dmg: 18, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "shockwave", life: 2.2, ground: 1, drops: [] },
    fallingBone:{ name: "Falling Bone",  w: 8,  h: 18, hp: 1,  dmg: 18, hostile: 1, fly: 1, projectile: 1, sprite: "fallingBone", grav: 900, drops: [] },
    // ---- 2nd boss: the Eye King (summoned at night with a Cursed Eye Artifact) ----
    giantEye:   { name: "Eye King",     w: 40, h: 40, hp: 3200, dmg: 30, hostile: 1, fly: 1, noclip: 1, boss: 1, slowDeath: 1, eyeBoss: 1, sprite: "giantEye", light: 0.5, kb: 0.04, drops: [] },
    servantEye: { name: "Servant Eye",   w: 14, h: 12, hp: 24, dmg: 12, hostile: 1, fly: 1, ai: "flyer", speed: 175, minion: 1, draw: "rot", sprite: "eye", drops: [] },
    eyeBolt:    { name: "Eye Bolt",      w: 8,  h: 8,  hp: 1,  dmg: 18, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "eyeBolt", light: 0.5, drops: [] },
    // ---- final boss: the Abyssal Wall (Hell Sanctum ritual). The body is the wall itself (contact only);
    //      its three weak points are separate mobs that ride along with it ----
    abyssWall:  { name: "The Abyssal Wall", w: 64, h: 320, hp: 1, dmg: 50, hostile: 1, fly: 1, noclip: 1, boss: 1, slowDeath: 1, wallBoss: 1, light: 0.6, kb: 0, drops: [] },
    infernalEye:{ name: "Infernal Eye",    w: 26, h: 26, hp: 2400, dmg: 0, hostile: 1, fly: 1, noclip: 1, boss: 1, wallPart: 1, sprite: "infernalEye", kb: 0, drops: [] },
    abyssMaw:   { name: "Abyssal Maw",     w: 30, h: 42, hp: 3600, dmg: 0, hostile: 1, fly: 1, noclip: 1, boss: 1, wallPart: 1, kb: 0, drops: [] },
    abyssLeech: { name: "Abyss Leech",     w: 14, h: 10, hp: 60, dmg: 20, hostile: 1, fly: 1, ai: "flyer", speed: 155, wallMinion: 1, draw: "rot", sprite: "abyssLeech", fireImmune: 1, drops: [] },
    hellBolt:   { name: "Hellfire Bolt",   w: 8,  h: 8,  hp: 1,  dmg: 26, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "hellBolt", light: 0.6, burn: 1, drops: [] },
    // ---- friendly shopkeepers (npcs.js has their looks, shops and the housing rules) ----
    npcMerchant:{ name: "Supply Merchant", w: 12, h: 28, hp: 500, npc: 1, fireImmune: 1, stepUp: 1, kb: 0, drops: [] },
    npcExplorer:{ name: "Explorer",        w: 12, h: 28, hp: 500, npc: 1, fireImmune: 1, stepUp: 1, kb: 0, drops: [] },
    npcArmorer: { name: "Armorer",         w: 12, h: 28, hp: 500, npc: 1, fireImmune: 1, stepUp: 1, kb: 0, drops: [] },
    boneMark:   { name: "Bone Mark",     w: 14, h: 6,  hp: 1,  dmg: 0,  hostile: 1, fly: 1, projectile: 1, sprite: "boneMark", life: 0.9, mark: 1, drops: [] },
    // ---- caves update (v1.22) ----
    // mushroom caves
    sporeling:  { name: "Sporeling",      w: 13, h: 15, hp: 40, dmg: 14, hostile: 1, ai: "walker", speed: 55, sight: 14, lunge: 1, sprite: "sporeling", kb: 0.8, stepUp: 1, light: 0.3, cave: "mushroom",
                  drops: [["sporeSac", 1, 2, 0.8], ["glowMushroom", 1, 2, 0.5], ["mushroom", 1, 2, 0.3]] },
    fungalFloater:{ name: "Fungal Floater", w: 14, h: 14, hp: 34, dmg: 13, hostile: 1, fly: 1, ai: "flyer", speed: 85, draw: "flap", sprite: "fungalFloater", light: 0.4, cave: "mushroom",
                  drops: [["sporeSac", 1, 1, 0.6], ["gel", 1, 2, 0.5]] },
    // crystal caverns
    crystalSlime:{ name: "Crystal Slime", w: 14, h: 11, hp: 55, dmg: 16, hostile: 1, ai: "slime", jump: 1.1, sprite: "crystalSlime", kb: 0.7, light: 0.35, cave: "crystal",
                  drops: [["crystalShard", 1, 3, 1], ["gel", 1, 2, 0.6], ["amethyst", 1, 1, 0.15], ["sapphire", 1, 1, 0.08]] },
    shardling:  { name: "Shardling",      w: 14, h: 13, hp: 50, dmg: 12, hostile: 1, ai: "turret", shoots: "crystalShot", sprite: "shardling", kb: 0, light: 0.3, cave: "crystal",
                  drops: [["crystalShard", 2, 4, 1], ["emerald", 1, 1, 0.08], ["ruby", 1, 1, 0.05], ["geode", 1, 1, 0.12]] },
    crystalShot:{ name: "Crystal Shard",  w: 6,  h: 6,  hp: 1,  dmg: 14, hostile: 1, fly: 1, projectile: 1, grav: 260, draw: "rot", sprite: "crystalShot", light: 0.4, drops: [] },
    // cave-ins: falling dust on the floor first, then a rock drops from the ceiling above it
    caveDust:   { name: "Falling Dust",   w: 14, h: 6,  hp: 1,  dmg: 0,  hostile: 1, fly: 1, projectile: 1, sprite: "dustMark", life: 1.3, mark: 1, spawns: "fallingRock", drops: [] },
    fallingRock:{ name: "Falling Rock",   w: 12, h: 12, hp: 1,  dmg: 20, hostile: 1, fly: 1, projectile: 1, sprite: "fallingRock", grav: 900, draw: "rot", drops: [] },
    // the Wandering Prospector (a travelling shopkeeper deep in the caves; caves.js brings and removes him)
    npcProspector:{ name: "Wandering Prospector", w: 12, h: 28, hp: 500, npc: 1, fireImmune: 1, stepUp: 1, kb: 0, drops: [] },
    // ---- sky update (v1.23): harpies circle the sky islands and throw feathers ----
    harpy:      { name: "Harpy",          w: 18, h: 14, hp: 60, dmg: 16, hostile: 1, fly: 1, ai: "flyer", speed: 165, swoop: 1, shoots: "harpyFeather", draw: "flap", sprite: "harpy", sky: 1,
                  drops: [["feather", 1, 3, 1], ["starstoneOre", 1, 2, 0.2]] },
    harpyFeather:{ name: "Harpy Feather", w: 7,  h: 7,  hp: 1,  dmg: 13, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "harpyFeather", drops: [] },
    // ---- The Puppeteer (v1.24, after the Abyssal Wall; summoned with a Cursed Marionette) ----
    // st: 0 hover, 2 dive wind-up, 3 dive, 5 stunned (all strings cut), 7 dying
    puppeteer:  { name: "The Puppeteer",  w: 44, h: 52, hp: 9000, dmg: 34, hostile: 1, fly: 1, noclip: 1, boss: 1, slowDeath: 1, sprite: "puppeteer", light: 0.4, kb: 0.02, drops: [] },
    // its strings: cut all four to stun it (they hang from its control bar down to knots near the ground)
    puppetString:{ name: "Puppet String", w: 12, h: 12, hp: 420, dmg: 0, hostile: 1, fly: 1, noclip: 1, puppetPart: 1, syncSt: 1, sprite: "puppetKnot", kb: 0, drops: [] },
    // a shadow copy of a player: their look, armor and weapon, fighting in their style (st = actor * 8 + limp * 4 + class)
    shadowCopy: { name: "Shadow Copy",    w: 12, h: 28, hp: 320, dmg: 22, hostile: 1, fly: 1, noclip: 1, puppetPart: 1, syncSt: 1, kb: 0.4, drops: [] },
    shadowWisp: { name: "Shadow Wisp",    w: 10, h: 10, hp: 24, dmg: 12, hostile: 1, fly: 1, ai: "flyer", speed: 170, puppetPart: 1, draw: "flap", sprite: "shadowWisp", light: 0.3, drops: [] },
    puppetNeedle:{ name: "Needle",        w: 6,  h: 6,  hp: 1,  dmg: 22, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "puppetNeedle", drops: [] },
    shadowArrow:{ name: "Shadow Arrow",   w: 6,  h: 6,  hp: 1,  dmg: 17, hostile: 1, fly: 1, projectile: 1, grav: 260, draw: "rot", sprite: "shadowArrow", drops: [] },
    shadowBolt: { name: "Shadow Bolt",    w: 8,  h: 8,  hp: 1,  dmg: 19, hostile: 1, fly: 1, projectile: 1, draw: "rot", sprite: "shadowBolt", light: 0.5, life: 2.5, drops: [] },
    threadMark: { name: "Thread",         w: 14, h: 6,  hp: 1,  dmg: 0,  hostile: 1, fly: 1, projectile: 1, sprite: "threadMark", life: 1.0, mark: 1, spawns: "threadNeedle", drops: [] },
    threadNeedle:{ name: "Falling Needle", w: 6, h: 14, hp: 1,  dmg: 24, hostile: 1, fly: 1, projectile: 1, sprite: "threadNeedle", grav: 1000, drops: [] }
  };
  const TYPE_LIST = Object.keys(TYPES);
  const MAX_MOBS = 30;
  const SEG_GAP = 11;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Centers of a bone serpent's body segments (behind the head), from its trail.
  function segmentPoints(m) {
    const out = [], tr = m.trail || [];
    let need = SEG_GAP, px = m.x + m.w / 2, py = m.y + m.h / 2;
    for (let i = tr.length - 1; i >= 0 && out.length < TYPES[m.type].segments; i--) {
      const [x, y] = tr[i];
      let d = Math.hypot(x - px, y - py);
      while (d >= need && out.length < TYPES[m.type].segments) {
        const k = need / d;
        px += (x - px) * k; py += (y - py) * k;
        out.push([px, py]);
        d = Math.hypot(x - px, y - py); need = SEG_GAP;
      }
      need -= d; px = x; py = y;
    }
    return out;
  }
  // Hit boxes [x, y, w, h] of a mob (more than one for the serpent).
  function boxes(m) {
    const b = [[m.x, m.y, m.w, m.h]];
    if (TYPES[m.type].segments) for (const [x, y] of segmentPoints(m)) b.push([x - 6, y - 6, 12, 12]);
    return b;
  }

  // api: world(), isSolid(tx,ty), getTile, getWall, liquidAt(tx,ty), players() -> [{x,y,w,h}],
  //      isAuthority(), isDay(), myActor(), killed(result) (authority: mob died to lava)
  function create(api, seed) {
    const mobs = new Map();
    let counter = 0, spawnTimer = 0, time = 0;
    const spawnerReady = new Map();
    const rng = WorldGen.mulberry32((seed ^ 0x6d0b5) | 0);

    const solidRect = (x, y, w, h) => {
      const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 0.001) / TS);
      const y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 0.001) / TS);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (api.isSolid(tx, ty)) return true;
      return false;
    };
    const inLava = (m) => (api.lavaAt || api.liquidAt)(Math.floor((m.x + m.w / 2) / TS), Math.floor((m.y + m.h - 2) / TS)) > 0;

    function moveBody(m, dt) {
      const t = TYPES[m.type];
      if (t.noclip) { m.x += m.vx * dt; m.y += m.vy * dt; return; }
      let dx = m.vx * dt;
      m.blocked = false;
      while (dx !== 0) {
        const st = clamp(dx, -1, 1);
        if (!solidRect(m.x + st, m.y, m.w, m.h)) m.x += st;
        else if (t.stepUp && m.onGround && !solidRect(m.x + st, m.y - TS, m.w, m.h)) {
          let lift = 1; while (lift <= TS && solidRect(m.x + st, m.y - lift, m.w, m.h)) lift++;
          m.y -= lift; m.x += st;
        } else { m.blocked = true; m.vx = t.fly ? -m.vx * 0.6 : 0; break; }
        dx -= st;
      }
      let dy = m.vy * dt;
      m.onGround = false;
      while (dy !== 0) {
        const st = clamp(dy, -1, 1);
        if (!solidRect(m.x, m.y + st, m.w, m.h)) m.y += st;
        else { if (st > 0) m.onGround = true; m.blocked = true; m.vy = t.fly ? -m.vy * 0.6 : 0; break; }
        dy -= st;
      }
      if (!t.fly && !m.onGround && m.vy >= 0 && solidRect(m.x, m.y + 1, m.w, m.h)) m.onGround = true;
    }

    function nearest(m, maxTiles) {
      let best = null;
      for (const p of api.players()) {
        const dx = (p.x + p.w / 2) - (m.x + m.w / 2), dy = (p.y + p.h / 2) - (m.y + m.h / 2);
        const d = Math.hypot(dx, dy);
        if (d < maxTiles * TS && (!best || d < best.d)) best = { p, dx, dy, d };
      }
      return best;
    }

    function spawn(type, x, y, extra) {
      const t = TYPES[type];
      if (!(extra && extra.force) && !t.projectile && api.noSpawn && api.noSpawn(x + t.w / 2, y + t.h / 2)) return null;   // e.g. the Sanctum
      if (!t.projectile && !(extra && extra.force)) { let n = 0; for (const m of mobs.values()) if (!TYPES[m.type].projectile && !TYPES[m.type].npc) n++; if (n >= MAX_MOBS) return null; }
      const m = Object.assign({
        id: api.myActor() * 100000 + (++counter), type, x, y, w: t.w, h: t.h, vx: 0, vy: 0,
        hp: t.hp, maxHp: t.hp, facing: rng() < 0.5 ? -1 : 1, dir: rng() < 0.5 ? -1 : 1,
        timer: rng(), onGround: false, hurt: 0, flee: 0, kbT: 0, lungeCd: 0, walk: 0, flying: 0, tx: x, ty: y,
        life: 0, shootCd: 2 + rng() * 2, tpCd: 6 + rng() * 4, lavaT: 0, trail: []
      }, extra || {});
      mobs.set(m.id, m);
      return m;
    }

    // ---------------- AI (authority only) ----------------
    function think(m, dt) {
      const t = TYPES[m.type];
      m.timer -= dt; m.flee -= dt; m.kbT -= dt; m.lungeCd -= dt; m.life += dt;
      if (t.minion && !eyeAlive()) { mobs.delete(m.id); return; }
      if (t.puppetPart && !puppeteer()) { mobs.delete(m.id); return; }
      if (t.wallMinion && !wallAlive()) { mobs.delete(m.id); return; }
      if (t.wallPart) { thinkWallPart(m, dt); return; }             // rides along with the wall (no own movement)
      if (t.npc) { thinkNpc(m, dt); moveBody(m, dt); return; }
      const day = api.isDay();
      if (t.passive) {
        const n = nearest(m, 12);
        const scared = m.flee > 0 || (n && n.d < (t.move === "bird" ? 5 : 3.5) * TS);
        if (scared && n) m.dir = n.dx > 0 ? -1 : 1;
        if (t.move === "bird" && scared && m.flying <= 0) m.flying = 2.5;
        if (m.flying > 0) {
          m.flying -= dt;
          m.vy = Math.max(m.vy - 700 * dt, -120);
          m.vx = m.dir * 120;
        } else {
          m.vy = Math.min(m.vy + 1200 * dt, 600);
          if (m.onGround && m.kbT <= 0) {
            if (t.move === "walk") {
              if (m.timer <= 0) { m.walkSpeed = scared ? t.run : (rng() < 0.6 ? t.amble : 0); if (!scared && rng() < 0.4) m.dir = -m.dir; m.timer = 1 + rng() * 2; }
              m.vx = m.dir * (scared ? t.run : (m.walkSpeed || 0));
              if (m.blocked) m.vy = -300;
            } else {
              m.vx *= 0.8;
              if (m.timer <= 0) {
                if (!scared && rng() < 0.4) m.dir = -m.dir;
                m.vy = scared ? -260 : -200; m.vx = m.dir * (scared ? 120 : 60);
                m.timer = scared ? 0.25 : 0.8 + rng() * 1.5;
              }
            }
          }
        }
      } else if (t.ai === "slime") {
        m.vy = Math.min(m.vy + 1200 * dt, 600);
        if (m.onGround && m.kbT <= 0) {
          m.vx *= 0.85;
          if (m.timer <= 0) {
            const n = nearest(m, 35);
            const dir = n ? Math.sign(n.dx) || 1 : (rng() < 0.5 ? -1 : 1);
            const big = t.jump || 1;
            m.vy = -(240 + rng() * 140) * big; m.vx = dir * (70 + rng() * 50) * big;
            m.timer = 0.9 + rng() * 0.9;
          }
        }
      } else if (t.ai === "flyer") {
        const bat = !!t.swoop, leaving = day && t.night;      // night flyers drift away at dawn
        const n = leaving ? null : nearest(m, 45);
        let desX, desY;
        if (leaving) { desX = m.dir * 80; desY = -120; }
        else if (n) {
          const k = t.speed / Math.max(1, n.d);
          desX = n.dx * k + (bat ? Math.sin(time * 7 + m.id) * 90 : 0);
          desY = n.dy * k + Math.sin(time * (bat ? 9 : 3) + m.id) * (bat ? 70 : 30);
          if (t.shoots) {                                     // hornets keep a little distance and fire stingers
            if (n.d < 7 * TS) { desX = -n.dx * k * 0.6; desY = -n.dy * k * 0.3 - 40; }
            m.shootCd -= dt;
            if (m.shootCd <= 0 && n.d < 18 * TS) {
              m.shootCd = 1.8 + rng() * 1.4;
              const sp = 210, kk = sp / Math.max(1, n.d);
              spawn(t.shoots, m.x + m.w / 2 - 3, m.y + m.h / 2 - 3, { vx: n.dx * kk, vy: n.dy * kk, owner: m.id });
            }
          }
        } else { desX = m.dir * 60; desY = Math.sin(time * 2 + m.id) * 25; }
        if (m.kbT <= 0) {
          const a = Math.min(1, dt * (bat ? 2.6 : 1.4)); // lazy steering: overshoots and swoops back
          m.vx += (desX - m.vx) * a; m.vy += (desY - m.vy) * a;
        }
      } else if (t.ai === "turret") {
        // antlions sit in the sand and lob sand balls in an arc
        m.vy = Math.min(m.vy + 1200 * dt, 600);
        if (m.kbT <= 0) m.vx *= 0.7;
        const n = nearest(m, 18);
        m.shootCd -= dt;
        if (n) {
          m.facing = n.dx > 0 ? 1 : -1;
          if (m.shootCd <= 0 && n.d < 16 * TS) {
            m.shootCd = 2.2 + rng() * 1.2;
            const g = TYPES[t.shoots].grav, tt = clamp(n.d / 230, 0.45, 1.1);
            spawn(t.shoots, m.x + m.w / 2 - 3, m.y - 4, { vx: n.dx / tt, vy: n.dy / tt - 0.5 * g * tt, owner: m.id });
          }
        }
      } else if (m.type === "fireImp") {
        const n = nearest(m, 40);
        m.shootCd -= dt; m.tpCd -= dt;
        if (n) {
          const side = n.dx > 0 ? -1 : 1;
          const gx = n.dx + side * 5 * TS, gy = n.dy - 3 * TS + Math.sin(time * 2 + m.id) * 10;
          if (m.kbT <= 0) { const a = Math.min(1, dt * 2); m.vx += (clamp(gx, -90, 90) - m.vx) * a; m.vy += (clamp(gy, -70, 70) - m.vy) * a; }
          m.facing = n.dx > 0 ? 1 : -1;
          if (m.shootCd <= 0 && n.d < 26 * TS) {
            m.shootCd = 2.6 + rng() * 1.6;
            const sp = 150, k = sp / Math.max(1, n.d);
            spawn("fireball", m.x + m.w / 2 - 4, m.y + 4, { vx: n.dx * k, vy: n.dy * k, owner: m.id });
          }
          if (m.tpCd <= 0 || n.d > 34 * TS) {
            m.tpCd = 7 + rng() * 5;
            for (let tries = 0; tries < 12; tries++) {
              const tx = n.p.x + (rng() < 0.5 ? -1 : 1) * (7 + rng() * 7) * TS, ty = n.p.y - (1 + rng() * 6) * TS;
              if (!solidRect(tx, ty, m.w, m.h)) { m.x = tx; m.y = ty; m.vx = m.vy = 0; m.tp = 0.4; break; }
            }
          }
        } else { m.vx *= 0.95; m.vy = Math.sin(time * 2 + m.id) * 20; }
      } else if (m.type === "boneSerpent") {
        const n = nearest(m, 70);
        let ang = Math.atan2(m.vy, m.vx || 0.01);
        const want = n ? Math.atan2(n.dy, n.dx) : ang + Math.sin(time * 0.7 + m.id) * 0.5;
        let diff = ((want - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        ang += clamp(diff, -2.4 * dt, 2.4 * dt);
        const sp = n && n.d < 6 * TS ? 210 : 165;
        if (m.kbT <= 0) { m.vx = Math.cos(ang) * sp; m.vy = Math.sin(ang) * sp; }
      } else if (m.type === "abyssWall") {
        thinkWall(m, dt);
      } else if (m.type === "giantEye") {
        thinkEye(m, dt);
      } else if (m.type === "puppeteer") {
        thinkPuppeteer(m, dt);
      } else if (m.type === "puppetString") {
        thinkString(m, dt); return;
      } else if (m.type === "shadowCopy") {
        thinkShadow(m, dt);
      } else if (m.type === "boneColossus") {
        thinkColossus(m, dt);
      } else if (m.type === "colossusHand") {
        if (!thinkHand(m, dt)) return;
      } else if (t.mark) {                               // bone rain warning: then a bone drops from the ceiling
        if (m.life > t.life) {
          mobs.delete(m.id);
          let cy = Math.floor(m.y / TS) - 1, k = 0;
          while (k++ < 18 && !api.isSolid(Math.floor((m.x + m.w / 2) / TS), cy - 1)) cy--;
          const what = t.spawns || "fallingBone";
          spawn(what, m.x + m.w / 2 - TYPES[what].w / 2, cy * TS + 2, { vy: 60 });
        }
        return;
      } else if (t.projectile) {
        if (m.life > (t.life || 4)) { mobs.delete(m.id); return; }
        if (t.ground) {                                   // shockwaves roll along the floor and stop at walls or ledges
          m.x += m.vx * dt;
          const fx = Math.floor((m.vx > 0 ? m.x + m.w : m.x) / TS), fy = Math.floor((m.y + m.h + 2) / TS);
          if (solidRect(m.x, m.y, m.w, m.h - 2) || !api.isSolid(fx, fy)) mobs.delete(m.id);
          return;
        }
        if (t.grav) m.vy = Math.min(m.vy + t.grav * dt, 500);
        m.x += m.vx * dt; m.y += m.vy * dt;
        if (solidRect(m.x, m.y, m.w, m.h)) mobs.delete(m.id);
        return;
      } else if (t.ai === "walker") {
        m.vy = Math.min(m.vy + 1200 * dt, 600);
        const n = nearest(m, t.sight || 16);
        const chasing = n && Math.abs(n.dy) < 8 * TS;
        if (m.kbT <= 0 && m.onGround) {
          if (chasing) {
            m.dir = Math.sign(n.dx) || m.dir;
            if (t.lunge && Math.abs(n.dx) < 2.5 * TS && m.lungeCd <= 0) { m.vy = -180; m.vx = m.dir * Math.max(220, t.speed * 1.6); m.lungeCd = 1.6; }
            else m.vx = m.dir * t.speed;
            if (m.blocked) m.vy = -340;
          } else {
            const fx = m.dir > 0 ? m.x + m.w + 2 : m.x - 2;
            const ledge = !api.isSolid(Math.floor(fx / TS), Math.floor((m.y + m.h + 4) / TS));
            if (m.blocked || ledge || m.timer <= 0) { m.dir = -m.dir; m.timer = 3 + rng() * 4; }
            m.vx = m.dir * 35;
          }
        }
      }
      moveBody(m, dt);
      if (t.boss) {                                                 // the Colossus never leaves its arena
        const body = m.type === "boneColossus" ? m : mobs.get(m.body);
        if (body && body.arena && (body.life || 0) >= EMERGE && !(body.hp <= 0)) keepInArena(m, body.arena, m.type === "colossusHand" ? 8 : 0);
      }
      if (Math.abs(m.vx) > 5 && m.type !== "fireImp" && t.ai !== "turret" && !t.boss) m.facing = m.vx > 0 ? 1 : -1;
      // lava burns everything that isn't from the Underworld
      if (!t.fireImmune && inLava(m)) {
        m.lavaT += dt;
        if (m.lavaT > 0.5) {
          m.lavaT = 0;
          const res = hit(m.id, 15, 0, -200);
          if (res) api.killed(res);
        }
      }
    }

    // ---------------- Bone Colossus (authority only) ----------------
    const dmgEvents = [];                                            // [mob, damage] for floating numbers (main.js)
    const EMERGE = 3;                                                // seconds it spends rising out of the floor
    const DEATH = 3.6;                                               // seconds of death animation before it's gone
    // The arena: measured once when it wakes (walls at mid height, so doorways don't count; ceiling; floor).
    // Every boss part is clamped inside it in every phase, so nothing can drift, dash or slam out of the room.
    function measureArena(px, floor) {
      const tx = Math.floor(px / TS), fy = Math.floor(floor / TS), row = fy - 5;
      let l = tx, r = tx, top = fy - 1;
      while (l > tx - 22 && !api.isSolid(l - 1, row)) l--;
      while (r < tx + 22 && !api.isSolid(r + 1, row)) r++;
      while (top > fy - 16 && !api.isSolid(tx, top - 1)) top--;
      const roomFloor = Math.max(floor, floorBelow((l + 2) * TS, floor - 2 * TS), floorBelow((r - 1) * TS, floor - 2 * TS));
      // a small room (e.g. summoned with an Ancient Skull inside a house): use an open box around it instead
      if (r - l + 1 < 16 || fy - top < 8) return { x0: px - 18 * TS, x1: px + 18 * TS, y0: floor - 14 * TS, y1: floor };
      return { x0: l * TS, x1: (r + 1) * TS, y0: top * TS, y1: Math.min(roomFloor, floor + 3 * TS) };
    }
    function keepInArena(m, a, below) {
      if (!a) return;
      if (m.x < a.x0) { m.x = a.x0; if (m.vx < 0) m.vx = 0; }
      if (m.x + m.w > a.x1) { m.x = a.x1 - m.w; if (m.vx > 0) m.vx = 0; }
      if (m.y < a.y0) { m.y = a.y0; if (m.vy < 0) m.vy = 0; }
      if (m.y + m.h > a.y1 + (below || 0)) { m.y = a.y1 + (below || 0) - m.h; if (m.vy > 0) m.vy = 0; }
    }
    const emerging = () => [...mobs.values()].some((b) => b.type === "boneColossus" && (b.life || 0) < EMERGE);
    const handsOf = (bodyId) => [...mobs.values()].filter((h) => h.type === "colossusHand" && h.body === bodyId);
    const phaseOf = (m, hands) => (hands.length ? 1 : (m.hp > m.maxHp / 2 ? 2 : 3));
    // top of the first solid tile at or below pixel (px, py)
    function floorBelow(px, py) {
      const tx = Math.floor(px / TS);
      for (let ty = Math.floor(py / TS); ty < Math.floor(py / TS) + 24; ty++) if (api.isSolid(tx, ty)) return ty * TS;
      return py + 6 * TS;
    }
    function boneRain(n, count) {
      for (let i = 0; i < count; i++) {
        const x = n.p.x + n.p.w / 2 + (i === 0 ? 0 : (rng() - 0.5) * 26 * TS);
        const fy = floorBelow(x, n.p.y);
        spawn("boneMark", x - 7, fy - 6, {});
      }
    }
    function shardFan(m, n, count, spread, speed) {
      const base = Math.atan2(n.dy, n.dx);
      for (let k = 0; k < count; k++) {
        const a = base + (count > 1 ? (k / (count - 1) - 0.5) * spread : 0);
        spawn("boneShard", m.x + m.w / 2 - 3, m.y + m.h - 8, { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, owner: m.id });
      }
    }
    // the skull: rises out of the floor and drifts after the nearest player, directing the hands' attacks
    function thinkColossus(m, dt) {
      const hands = handsOf(m.id), phase = phaseOf(m, hands), t = TYPES.boneColossus;
      const n = nearest(m, 80);
      if (!m.floor) m.floor = floorBelow(m.x + m.w / 2, m.y + m.h);
      if (m.hp <= 0) {                                               // death animation (everyone sees it from hp 0)
        m.vx = 0; m.vy = 10;
        if ((m.deathT || 0) >= DEATH) {
          mobs.delete(m.id);
          api.killed({ id: m.id, type: m.type, x: Math.round(m.x + m.w / 2), y: Math.round(m.y + m.h / 2), drops: [], lava: 0 });
        }
        return;
      }
      if (m.life < EMERGE) {                                         // rising out of the ground
        const k = Math.min(1, m.life / (EMERGE - 0.4)), e = k * k * (3 - 2 * k);
        const goal = m.floor - 7 * TS - m.h;
        m.vx = 0; m.vy = 0; m.y = m.startY + (goal - m.startY) * e + Math.sin(m.life * 40) * (1 - k) * 1.5;
        return;
      }
      if (!n) { m.vx *= 0.9; m.vy *= 0.9; return; }
      if (m.homeX === undefined) m.homeX = m.x;
      m.facing = n.dx > 0 ? 1 : -1;
      m.atkCd = (m.atkCd === undefined ? 2 : m.atkCd) - dt * (phase === 3 ? 1.5 : 1);
      const steer = (tx, ty, sp, k) => { const a = Math.min(1, dt * k); m.vx += (clamp((tx - m.x) * 2, -sp, sp) - m.vx) * a; m.vy += (clamp((ty - m.y) * 2, -sp, sp) - m.vy) * a; };
      const hoverY = m.floor - (phase === 1 ? 7 : 5.5) * TS - m.h + Math.sin(time * 1.4) * 6;
      const px = clamp(n.p.x + n.p.w / 2 - m.w / 2, m.homeX - 9 * TS, m.homeX + 9 * TS);   // stays in its arena
      // skull dive (phases 2-3): rear up, then crash down onto you and stay stuck for a moment
      if (m.act === "rear") { steer(m.x, hoverY - 2 * TS, 120, 4); if ((m.actT -= dt) <= 0) { m.act = "dive"; m.actT = 1.2; m.diveX = px; } return; }
      if (m.act === "dive") {
        m.vx = clamp((m.diveX - m.x) * 3, -260, 260); m.vy = Math.min(m.vy + 2200 * dt, 640);
        if (m.y + m.h >= m.floor - 2 || (m.actT -= dt) <= 0) { m.y = Math.min(m.y, m.floor - m.h); m.vx = m.vy = 0; m.act = "stuck"; m.actT = phase === 3 ? 0.8 : 1.1; }
        return;
      }
      if (m.act === "stuck") { m.vx = m.vy = 0; if ((m.actT -= dt) <= 0) { m.act = ""; m.atkCd = 1.2; } return; }
      steer(px, hoverY, 70, 1.6);
      if (m.atkCd > 0) return;
      const idle = hands.filter((h) => h.state === "hover");
      if (phase === 1) {
        if (idle.length < hands.length) return;                     // wait for both hands to come back
        const r = rng();
        if (hands.length === 2 && r < 0.3) {                         // CRUSH: both hands clap together on you
          for (const h of hands) { h.state = "crushWind"; h.timer = 0.9; }
          m.atkCd = 3.2;
        } else if (hands.length === 2 && r < 0.55) {                 // DOUBLE SLAM: both fists, shockwaves roll out
          for (const h of hands) { h.state = "rise"; h.timer = 1.1; h.wave = 1; h.offset = h.side * 2.5 * TS; }
          m.atkCd = 3.4;
        } else if (r < 0.8) {                                        // a single slam or sweep
          const h = hands[Math.floor(rng() * hands.length)];
          if (rng() < 0.55) { h.state = "rise"; h.timer = hands.length < 2 ? 0.7 : 1.0; h.wave = hands.length < 2 ? 1 : 0; h.offset = 0; }
          else { h.state = "wind"; h.timer = hands.length < 2 ? 0.55 : 0.8; }
          m.atkCd = hands.length < 2 ? 1.4 : 2.0;
        } else {                                                     // the skull spits a fan of bone shards
          shardFan(m, n, 3, 0.56, 200);
          m.atkCd = 1.6;
        }
      } else {
        const r = rng();
        if (r < 0.35) { boneRain(n, phase === 3 ? 9 : 6); m.atkCd = phase === 3 ? 2.2 : 3; }
        else if (r < 0.65) { m.act = "rear"; m.actT = phase === 3 ? 0.5 : 0.8; m.atkCd = 2; }
        else if (phase === 3) {                                      // the open ribcage fires shards in every direction
          for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2 + rng() * 0.2; spawn("boneShard", m.x + m.w / 2 - 3, m.y + m.h + 18, { vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, owner: m.id }); }
          m.atkCd = 2.2;
        } else { shardFan(m, n, 5, 0.9, 220); m.atkCd = 2.2; }
      }
    }
    // hands: the skull tells them what to do; on their own they just hover beside it
    function thinkHand(m, dt) {
      const body = mobs.get(m.body);
      if (!body) { mobs.delete(m.id); return false; }
      const n = nearest(m, 80), side = m.side;
      const alone = handsOf(m.body).length < 2;
      m.facing = side;
      const steer = (tx, ty, sp, k) => {
        const a = Math.min(1, dt * k);
        m.vx += (clamp((tx - m.x) * 4, -sp, sp) - m.vx) * a; m.vy += (clamp((ty - m.y) * 4, -sp, sp) - m.vy) * a;
      };
      if (body.life < EMERGE) {                                      // hands burst out of the floor partway through
        m.facing = side;
        if (body.life < EMERGE * 0.45) {
          if (m.floorH === undefined) m.floorH = floorBelow(m.x + m.w / 2, body.floor - 2 * TS);
          m.vx = m.vy = 0; m.y = m.floorH + 10; return true;
        }
        const a = Math.min(1, dt * 5);
        m.vx += (clamp((body.x + body.w / 2 + side * 62 - m.w / 2 - m.x) * 5, -420, 420) - m.vx) * a;
        m.vy += (clamp((body.y + body.h + 24 - m.y) * 5, -520, 520) - m.vy) * a;
        return true;
      }
      if (!n && m.state !== "hover") m.state = "hover";
      if (m.kbT > 0) return true;
      const pcx = n ? n.p.x + n.p.w / 2 : 0, px = pcx - m.w / 2, feet = n ? n.p.y + n.p.h : 0;
      const landed = () => {                                         // a slam hit the floor
        m.state = "stuck"; m.vx = m.vy = 0; m.timer = alone ? 0.55 : 0.85;
        if (m.wave) {
          const fy = floorBelow(m.x + m.w / 2, m.y + m.h - 4);
          for (const d of [-1, 1]) spawn("shockwave", m.x + m.w / 2 - 8 + d * 10, fy - 12, { vx: d * 250, owner: m.id });
          m.wave = 0;
        }
      };
      switch (m.state) {
        case "rise":                                                 // get above the player...
          steer(px + (m.offset || 0), feet - 7 * TS, alone ? 420 : 340, 6);
          if (m.timer <= 0) { m.state = "slam"; m.vx = 0; m.vy = 60; m.slamY = feet; m.timer = 1.4; }
          break;
        case "slam":                                                 // ...and come crashing down
          m.vx *= 0.85; m.vy = Math.min(m.vy + 2600 * dt, 700);
          if ((m.y + m.h >= m.slamY - 2 && solidRect(m.x + 2, m.y + m.h, m.w - 4, 2)) || m.y + m.h > m.slamY + 2 * TS || m.timer <= 0) landed();
          break;
        case "stuck":                                                // stuck in the floor for a moment: hit it!
          m.vx = m.vy = 0;
          if (m.timer <= 0) m.state = "hover";
          break;
        case "wind":                                                 // pull back beside the player...
          steer(px + side * 7 * TS, feet - m.h - 2, 360, 6);
          if (m.timer <= 0) { m.state = "sweep"; m.vx = -side * (alone ? 480 : 410); m.vy = 0; m.timer = 0.85; }
          break;
        case "sweep":                                                // ...then swipe straight across
          m.vy *= 0.9;
          if (m.timer <= 0) m.state = "hover";
          break;
        case "crushWind":                                            // CRUSH: line up on either side of you...
          steer(px + side * 6 * TS, feet - m.h - 4, 420, 7);
          if (m.timer <= 0) { m.state = "crush"; m.crushX = pcx; m.vx = -side * 560; m.vy = 0; m.timer = 0.7; }
          break;
        case "crush":                                                // ...then smash together
          m.vy *= 0.8;
          if (side * (m.x + m.w / 2 - m.crushX) <= 6 || m.timer <= 0) { m.state = "stuck"; m.vx = m.vy = 0; m.timer = 0.6; }
          break;
        default: {
          m.state = "hover";
          steer(body.x + body.w / 2 + side * 62 - m.w / 2, body.y + body.h + 24 + Math.sin(time * 2 + side) * 6, 200, 4);
        }
      }
      return true;
    }
    // wake the Bone Colossus above (px, py) (pixels); only one at a time
    // It claws its way up out of the floor first (EMERGE seconds: harmless and can't be hurt yet).
    function summonColossus(px, py) {
      if ([...mobs.values()].some((m) => m.type === "boneColossus")) return null;
      const floor = floorBelow(px, py), y0 = floor + 6, k = hpScale(px, py);
      const bhp = Math.round(TYPES.boneColossus.hp * k), hhp = Math.round(TYPES.colossusHand.hp * k);
      const b = spawn("boneColossus", px - TYPES.boneColossus.w / 2, y0, { force: 1, facing: 1, atkCd: 1.5, floor, startY: y0, homeX: px - TYPES.boneColossus.w / 2, arena: measureArena(px, floor), hp: bhp, maxHp: bhp });
      for (const side of [-1, 1]) spawn("colossusHand", px + side * 62 - 14, floor + 12, { force: 1, body: b.id, side, facing: side, state: "hover", timer: 0, hp: hhp, maxHp: hhp });
      return b;
    }

    // ---------------- boss HP scaling ----------------
    // +35% HP for every extra player in the fight (players within ~60 tiles when it appears)
    function hpScale(px, py) {
      const n = api.players().filter((p) => Math.hypot(p.x + p.w / 2 - px, p.y + p.h / 2 - py) < 60 * TS).length;
      return 1 + 0.35 * Math.max(0, n - 1);
    }

    // ---------------- The Puppeteer (authority only) ----------------
    const PUP_DEATH = 3.2, STUN = 7, STRINGS = 4;
    const puppeteer = () => { for (const m of mobs.values()) if (m.type === "puppeteer") return m; return null; };
    const pupParts = (type) => [...mobs.values()].filter((x) => x.type === type);
    const CLS = ["melee", "ranged", "magic", "summon"];
    function summonPuppeteer(px, py) {
      if (puppeteer()) return null;
      const k = hpScale(px, py), hp = Math.round(TYPES.puppeteer.hp * k);
      const m = spawn("puppeteer", px - TYPES.puppeteer.w / 2, py, { force: 1, hp, maxHp: hp, st: 0, atkCd: 3, k, copyCd: {}, cycle: 0 });
      growStrings(m);
      return m;
    }
    function growStrings(m) {
      const hp = Math.round(TYPES.puppetString.hp * (m.k || 1));
      for (let i = 0; i < STRINGS; i++) spawn("puppetString", m.x + m.w / 2, m.y + m.h, { force: 1, slot: i, hp, maxHp: hp, st: 0 });
    }
    // where string i's knot hangs: spread out below the puppeteer, swaying, near the ground the fighters stand on
    function knotPos(m, i) {
      const cx = m.x + m.w / 2, sway = Math.sin(time * 0.9 + i * 1.7) * 18;
      const off = [-150, -55, 55, 150][i];
      return { x: cx + off + sway - 6, y: m.y + m.h + 70 + Math.abs(off) * 0.25 + Math.cos(time * 1.3 + i) * 10 };
    }
    function thinkString(m, dt) {
      const pm = puppeteer();
      if (!pm) { mobs.delete(m.id); return; }
      const k = knotPos(pm, m.slot), stunned = pm.st === 5;
      m.vx = (k.x - m.x) * 6; m.vy = stunned ? 0 : (k.y - m.y) * 6;
      m.x += m.vx * dt; m.y += m.vy * dt;
    }
    function thinkPuppeteer(m, dt) {
      const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
      if (m.hp <= 0) {                                              // death: it slumps and falls apart
        m.st = 7; m.vx *= 0.9; m.vy = 25;
        for (const x of [...mobs.values()]) if (TYPES[x.type].puppetPart) mobs.delete(x.id);
        if ((m.deathT || 0) >= PUP_DEATH) { mobs.delete(m.id); api.killed({ id: m.id, type: m.type, x: Math.round(cx), y: Math.round(cy), drops: [], lava: 0 }); }
        return;
      }
      const n = nearest(m, 100);
      if (!n) { for (const x of [...mobs.values()]) if (TYPES[x.type].puppetPart) mobs.delete(x.id); mobs.delete(m.id); return; }   // everyone left
      const enraged = m.hp <= m.maxHp / 2;
      const strings = pupParts("puppetString").length;
      // all strings cut: stunned (sinks a little, can't attack, its puppets go limp), then the strings grow back
      if (m.st !== 5 && strings === 0) { m.st = 5; m.stunT = 0; }
      if (m.st === 5) {
        m.stunT += dt; m.vx *= 0.9; m.vy = m.stunT < 1 ? 70 : 0;
        if (m.stunT >= STUN) { m.st = 0; growStrings(m); m.atkCd = 1.5; }
        return;
      }
      // shadow copies: one for every fighter nearby, coming back a while after being destroyed
      for (const f of (api.fighters ? api.fighters() : [])) {
        if (Math.hypot(f.x - cx, f.y - cy) > 80 * TS) continue;
        if (pupParts("shadowCopy").some((s) => Math.floor((s.st || 0) / 8) === f.actor)) continue;
        if ((m.copyCd[f.actor] || 0) > time) continue;
        m.copyCd[f.actor] = time + (enraged ? 7 : 11);
        if (m.life < 1.5) { m.copyCd[f.actor] = time + 2; continue; }       // first ones drop in shortly after it appears
        const hp = Math.round(TYPES.shadowCopy.hp * (enraged ? 1.2 : 1));
        spawn("shadowCopy", cx - 6, m.y + m.h, { force: 1, of: f.actor, cls: Math.max(0, CLS.indexOf(f.cls)), hp, maxHp: hp, st: f.actor * 8 + Math.max(0, CLS.indexOf(f.cls)), atkCd: 1.5, vy: 120 });
      }
      m.atkCd -= dt;
      if (m.st === 2) {                                             // dive wind-up: it shakes, then plunges at you
        m.vx *= 0.85; m.vy *= 0.85;
        if (m.atkCd <= 0) { const d = Math.max(1, n.d); m.st = 3; m.vx = n.dx / d * (enraged ? 620 : 520); m.vy = n.dy / d * (enraged ? 620 : 520); m.diveT = 0; }
        return;
      }
      if (m.st === 3) {
        m.diveT += dt;
        if (m.diveT > 0.75) {
          m.st = 0; m.atkCd = enraged ? 1.6 : 2.4;
          if (enraged) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; spawn("puppetNeedle", cx - 3, cy - 3, { vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, owner: m.id }); }
        }
        return;
      }
      // hover above its target, swaying side to side
      const tx = n.p.x + n.p.w / 2 + Math.sin(time * 0.45 + m.id) * 7 * TS - m.w / 2, ty = n.p.y - 9 * TS - m.h / 2;
      m.vx += ((tx - m.x) * 1.6 - m.vx) * Math.min(1, dt * 2.5);
      m.vy += ((ty - m.y) * 1.6 - m.vy) * Math.min(1, dt * 2.5);
      m.facing = n.dx > 0 ? 1 : -1;
      if (m.atkCd > 0) return;
      const pick = m.cycle++ % 3;
      if (pick === 0) {                                             // needle fan from the control bar
        const count = enraged ? 9 : 5, spread = enraged ? 1.2 : 0.8, base = Math.atan2(n.dy, n.dx);
        for (let i = 0; i < count; i++) {
          const a = base + (i / (count - 1) - 0.5) * spread;
          spawn("puppetNeedle", cx - 3, m.y, { vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, owner: m.id });
        }
        m.atkCd = enraged ? 1.6 : 2.4;
      } else if (pick === 1) { m.st = 2; m.atkCd = 0.8; m.vx = m.vy = 0; }   // dive (telegraphed)
      else {                                                        // thread rain: needles drop from above onto the floor near you
        for (let i = 0; i < (enraged ? 7 : 5); i++) {
          const x = n.p.x + n.p.w / 2 + (i === 0 ? 0 : (rng() - 0.5) * 24 * TS);
          const fy = floorBelow(x, n.p.y);
          spawn("threadMark", x - 7, fy - 6, {});
        }
        m.atkCd = enraged ? 1.8 : 2.6;
      }
    }
    // shadow copies dangle from the puppeteer's strings and fight like the player they copy
    function thinkShadow(m, dt) {
      const pm = puppeteer();
      if (!pm) { mobs.delete(m.id); return; }
      const limp = pm.st === 5 || pm.st === 7;
      m.st = (m.of || 0) * 8 + (limp ? 4 : 0) + (m.cls || 0);
      if (limp) { m.vx *= 0.9; m.vy = Math.min(m.vy + 300 * dt, 60); return; }
      // chase the player it copies, or whoever is closest
      let n = null;
      for (const f of (api.fighters ? api.fighters() : [])) if (f.actor === m.of) {
        const dx = f.x + 6 - (m.x + m.w / 2), dy = f.y + 14 - (m.y + m.h / 2);
        n = { p: { x: f.x, y: f.y, w: 12, h: 28 }, dx, dy, d: Math.hypot(dx, dy) };
      }
      if (!n || n.d > 60 * TS) n = nearest(m, 60);
      if (!n) { m.vx *= 0.95; m.vy *= 0.95; return; }
      m.atkCd -= dt;
      m.facing = n.dx > 0 ? 1 : -1;
      const cls = CLS[m.cls || 0], d = Math.max(1, n.d);
      if (cls === "melee") {
        if (m.dashT > 0) { m.dashT -= dt; return; }
        const k = 150 / d;
        m.vx += (n.dx * k - m.vx) * Math.min(1, dt * 3); m.vy += (n.dy * k + Math.sin(time * 3 + m.id) * 30 - m.vy) * Math.min(1, dt * 3);
        if (m.atkCd <= 0 && d < 8 * TS) { m.vx = n.dx / d * 430; m.vy = n.dy / d * 430; m.dashT = 0.4; m.atkCd = 1.7; }
        return;
      }
      // ranged classes keep their distance: hover off to one side, a bit above
      const side = m.dir || 1, wantX = n.p.x + n.p.w / 2 - side * 8 * TS, wantY = n.p.y - 2 * TS + Math.sin(time * 2 + m.id) * 12;
      m.vx += ((wantX - m.x) * 2 - m.vx) * Math.min(1, dt * 2); m.vy += ((wantY - m.y) * 2 - m.vy) * Math.min(1, dt * 2);
      if (m.atkCd > 0 || d > 22 * TS) return;
      const sx = m.x + m.w / 2 - 3, sy = m.y + 10;
      if (cls === "ranged") {
        const tt = clamp(d / 420, 0.25, 0.9), g = TYPES.shadowArrow.grav;
        spawn("shadowArrow", sx, sy, { vx: n.dx / tt, vy: n.dy / tt - 0.5 * g * tt, owner: m.id });
        m.atkCd = 1.2;
      } else if (cls === "magic") {
        for (let i = -1; i <= 1; i++) { const a = Math.atan2(n.dy, n.dx) + i * 0.16; spawn("shadowBolt", sx, sy, { vx: Math.cos(a) * 280, vy: Math.sin(a) * 280, owner: m.id }); }
        m.atkCd = 2.1;
      } else {
        if (pupParts("shadowWisp").filter((w) => w.owner === m.id).length < 2) spawn("shadowWisp", sx, sy, { force: 1, owner: m.id });
        m.atkCd = 3.5;
      }
    }

    // ---------------- Eye King (authority only) ----------------
    // st (synced, so everyone sees the telegraphs): 0 hover/circle, 1 dash wind-up, 2 dash, 3 beam charge,
    // 4 beam sweep, 5 transform (phase 2 starts), 6 flying away, 7 dying
    const EYE_DEATH = 3;
    const MAX_SERVANTS = 12;                                         // mini eyes alive at once
    const eyeAlive = () => { for (const m of mobs.values()) if (m.type === "giantEye") return true; return false; };
    function summonEye(px, py) {
      if (eyeAlive()) return null;
      const k = hpScale(px, py), hp = Math.round(TYPES.giantEye.hp * k);
      return spawn("giantEye", px - TYPES.giantEye.w / 2, py, { force: 1, hp, maxHp: hp, st: 0, atkCd: 2.5, orbit: rng() * 6 });
    }
    function thinkEye(m, dt) {
      const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
      if (m.hp <= 0) {                                              // death animation, then gone
        m.st = 7; m.vx *= 0.9; m.vy = 18;
        if ((m.deathT || 0) >= EYE_DEATH) { mobs.delete(m.id); api.killed({ id: m.id, type: m.type, x: Math.round(cx), y: Math.round(cy), drops: [], lava: 0 }); }
        return;
      }
      const n = nearest(m, 90);
      if (m.st === 6 || api.isDay() || !n) {                       // daylight or nobody left: fly off into the sky
        if (m.st !== 6) { m.st = 6; m.leaveT = 0; }
        m.leaveT += dt; m.vx *= 0.96; m.vy = Math.max(m.vy - 900 * dt, -460);
        if (m.leaveT > 3) mobs.delete(m.id);
        return;
      }
      const enraged = m.hp <= m.maxHp / 2;
      const pcx = n.p.x + n.p.w / 2, pcy = n.p.y + n.p.h / 2;
      const steer = (tx, ty, sp, k) => { const a = Math.min(1, dt * k); m.vx += (clamp((tx - m.x) * 2.5, -sp, sp) - m.vx) * a; m.vy += (clamp((ty - m.y) * 2.5, -sp, sp) - m.vy) * a; };
      const bolt = (a, sp) => spawn("eyeBolt", cx - 4 + Math.cos(a) * 22, cy - 4 + Math.sin(a) * 22, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, owner: m.id });
      if (enraged && !m.transformed) {                              // transforms, spitting out a big ring of mini eyes
        m.transformed = 1; m.st = 5; m.stT = 1.6;
        const have = [...mobs.values()].filter((e) => e.type === "servantEye").length;
        for (let i = 0; i < Math.min(8, MAX_SERVANTS - have); i++) { const a = (i / 8) * Math.PI * 2; spawn("servantEye", cx - 7, cy - 6, { force: 1, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220 }); }
      }
      m.stT = (m.stT || 0) - dt;
      if (m.st === 5) { m.vx *= 0.9; m.vy *= 0.9; if (m.stT <= 0) { m.st = 0; m.atkCd = 0.8; } return; }
      if (m.st === 1) {                                             // dash wind-up: back off a little, eye locked on
        const dx = m.aimX - cx, dy = m.aimY - cy, d = Math.hypot(dx, dy) || 1;
        m.vx += (-dx / d * 60 - m.vx) * Math.min(1, dt * 6); m.vy += (-dy / d * 60 - m.vy) * Math.min(1, dt * 6);
        if (m.stT <= 0) { m.st = 2; m.stT = 0.55; const sp = enraged ? 600 : 520; m.vx = dx / d * sp; m.vy = dy / d * sp; }
        return;
      }
      if (m.st === 2) {                                             // the dash itself (straight line, through blocks)
        if (m.stT <= 0) {
          m.dashes--;
          if (m.dashes > 0) { m.st = 1; m.stT = enraged ? 0.42 : 0.55; m.aimX = pcx; m.aimY = pcy; }
          else { m.st = 0; m.atkCd = enraged ? 1.1 : 1.7; m.vx *= 0.4; m.vy *= 0.4; }
        }
        return;
      }
      if (m.st === 3) {                                             // eye-beam charge: hover, tracking you
        m.vx *= 0.88; m.vy *= 0.88; m.aim = Math.atan2(pcy - cy, pcx - cx);
        if (m.stT <= 0) { m.st = 4; m.stT = 1.2; m.sweep = m.aim - 0.7 * m.sweepDir; m.fireT = 0; }
        return;
      }
      if (m.st === 4) {                                             // sweep a stream of eye bolts across ~80 degrees
        m.vx *= 0.88; m.vy *= 0.88; m.sweep += m.sweepDir * 1.4 * dt / 1.2;
        m.fireT -= dt;
        if (m.fireT <= 0) { m.fireT = 0.085; bolt(m.sweep, 330); }
        if (m.stT <= 0) { m.st = 0; m.atkCd = 1.4; }
        return;
      }
      // hover: circle around and above the player
      m.st = 0;
      m.orbit += dt * (enraged ? 1.1 : 0.8);
      steer(pcx + Math.cos(m.orbit) * 9 * TS - m.w / 2, pcy - 6 * TS + Math.sin(m.orbit * 2) * 2 * TS - m.h / 2, enraged ? 250 : 210, 2.5);
      m.atkCd -= dt;
      if (m.atkCd > 0) return;
      const r = rng(), minions = [...mobs.values()].filter((e) => e.type === "servantEye").length;
      const swarm = (count) => {                                    // a ring of servant eyes bursts out of it
        const n2 = Math.min(count, MAX_SERVANTS - minions);
        for (let i = 0; i < n2; i++) { const a = (i / n2) * Math.PI * 2 + rng() * 0.3; spawn("servantEye", cx - 7, cy - 6, { force: 1, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190 }); }
      };
      const dash = (count, wind) => { m.st = 1; m.stT = wind; m.dashes = count; m.aimX = pcx; m.aimY = pcy; };
      if (!enraged) {
        if (r < 0.4 && minions < MAX_SERVANTS - 2) { swarm(4 + Math.floor(rng() * 3)); m.atkCd = 2.4; }   // a swarm of mini eyes
        else dash(rng() < 0.4 ? 2 : 1, 0.7);
      } else if (r < 0.35) dash(3, 0.5);
      else if (r < 0.65) { m.st = 3; m.stT = 0.8; m.sweepDir = rng() < 0.5 ? -1 : 1; }
      else if (r < 0.85 && minions < MAX_SERVANTS - 2) { swarm(6); m.atkCd = 2; }
      else {                                                        // aimed fan of bolts (+ a couple of servants)
        const a = Math.atan2(pcy - cy, pcx - cx);
        for (const s of [-0.25, 0, 0.25]) bolt(a + s, 300);
        swarm(2);
        m.atkCd = 1.3;
      }
    }

    // ---------------- the Abyssal Wall (authority only) ----------------
    // Body st: 0 advance, 1 slam (reached the far end), 2 retreat, 7 dying. Eye st: 0 idle, 1 volley charge,
    // 3 beam charge, 4 beam sweep. Maw st: 0 closed, 1 open (takes bonus damage, spits leeches), 5 inhale
    // (suction telegraph, enraged only), 6 suction. Enraged below 30% of its total HP.
    const WALL_EMERGE = 3, WALL_DEATH = 4;
    const wallAlive = () => { for (const m of mobs.values()) if (m.type === "abyssWall") return true; return false; };
    const partsOf = (id) => [...mobs.values()].filter((p) => p.wallId === id);
    const wallTotal = (id) => partsOf(id).reduce((a, p) => a + Math.max(0, p.hp), 0);
    function summonAbyssWall(s, k) {
      if (!s || wallAlive()) return null;
      const px = ((s.pit[0] + s.pit[1] + 1) / 2) * TS;
      const y0 = s.floor * TS + 30;
      const b = spawn("abyssWall", px - 32, y0, { force: 1, facing: 1, st: 0, startY: y0, scale: k || 1 });
      return b;
    }
    function thinkWall(m, dt) {
      const s = api.world().sanctum;
      if (!s) { mobs.delete(m.id); return; }
      const top = s.top * TS, floorY = s.floor * TS, ax0 = s.x0 * TS, ax1 = (s.x1 + 1) * TS;
      m.vy = 0;
      if (m.hp <= 0) {                                               // dying: it sinks back into the abyss
        m.st = 7; m.vx = 0; m.vy = 40;
        if ((m.deathT || 0) >= WALL_DEATH) {
          mobs.delete(m.id);
          api.killed({ id: m.id, type: m.type, x: Math.round(m.x + m.w / 2), y: Math.round(floorY - 160), drops: [], lava: 0 });
          if (api.wallEnded) api.wallEnded("dead");
        }
        return;
      }
      if (m.life < WALL_EMERGE) {                                    // rising out of the pit
        const k = Math.min(1, m.life / (WALL_EMERGE - 0.3)), e = k * k * (3 - 2 * k);
        m.vx = 0; m.y = m.startY + (top - m.startY) * e;
        return;
      }
      m.y = top;
      if (!m.spawned) {                                              // the eyes and the maw open
        m.spawned = 1;
        const k = m.scale || 1, eh = Math.round(TYPES.infernalEye.hp * k), mh = Math.round(TYPES.abyssMaw.hp * k);
        spawn("infernalEye", m.x + m.w - 20, top + 70, { force: 1, wallId: m.id, frac: 0.22, hp: eh, maxHp: eh, st: 0, atk: 2, facing: 1 });
        spawn("infernalEye", m.x + m.w - 20, top + 230, { force: 1, wallId: m.id, frac: 0.74, hp: eh, maxHp: eh, st: 0, atk: 3.2, facing: 1 });
        spawn("abyssMaw", m.x + m.w - 24, top + 140, { force: 1, wallId: m.id, frac: 0.48, hp: mh, maxHp: mh, st: 0, atk: 2.5, facing: 1 });
        m.maxHp = 2 * eh + mh;                                       // the boss bar's total (synced)
        if (api.wallRisen) api.wallRisen();                          // it's out: the pit closes behind it
      }
      if (!partsOf(m.id).length) { m.hp = 0; m.deathT = 0; m.st = 7; m.vx = 0; return; }
      // anyone still in the arena? (wipe or everyone left: it sinks away after a few seconds)
      const inside = api.players().filter((p) => p.x > ax0 - 6 * TS && p.x < ax1 + 6 * TS && p.y > top - 10 * TS && p.y < floorY + 8 * TS);
      if (!inside.length) {
        m.vx = 0; m.idleT = (m.idleT || 0) + dt;
        if (m.idleT > 6) { for (const p of partsOf(m.id)) mobs.delete(p.id); mobs.delete(m.id); if (api.wallEnded) api.wallEnded("left"); }
        return;
      }
      m.idleT = 0;
      const enraged = wallTotal(m.id) < 0.3 * m.maxHp;
      const front = m.x + m.w, lead = Math.max(...inside.map((p) => p.x + p.w / 2 - front));
      if (m.st === 1) {                                              // slam into the far end, then retreat
        m.vx = 340;
        if (front >= ax1 - TS) { m.st = 2; m.vx = -150; }
      } else if (m.st === 2) {
        m.vx = -150;
        if (m.x <= (ax0 + ax1) / 2 - m.w / 2) m.st = 0;
      } else {                                                       // advance, rubber-banded to the party
        m.st = 0;
        const base = enraged ? 34 : 26;
        m.vx = lead > 30 * TS ? base * 1.8 : (lead < 6 * TS ? base * 0.65 : base);
        if (front >= ax1 - 5 * TS) m.st = 1;
      }
      // dissolve player-built blocks in its path so nobody gets snagged (the arena itself is left alone)
      const tx = Math.floor((front + 4) / TS);
      if (api.clearBuilt) for (let ty = s.top; ty < s.floor; ty++) api.clearBuilt(tx, ty);
    }
    function thinkWallPart(m, dt) {
      const body = mobs.get(m.wallId), s = api.world().sanctum;
      if (!body || !s) { mobs.delete(m.id); return; }
      // sit exactly in its socket / mouth on the body sprite (WallArt, sprites.js); the sprite's x=EDGE is the body's front
      const A = window.WallArt, top = s.top * TS, ox = body.x + body.w - A.EDGE;
      const spot = m.type === "abyssMaw" ? A.maw : A.eyes[m.frac < 0.5 ? 0 : 1];
      m.x = ox + spot.cx - m.w / 2; m.y = top + spot.cy - m.h / 2; m.vx = body.vx; m.vy = 0; m.facing = 1;
      if (body.hp <= 0) { m.st = 0; return; }
      const enraged = wallTotal(body.id) < 0.3 * body.maxHp, n = nearest(m, 120);
      const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
      m.stT = (m.stT || 0) - dt;
      if (m.type === "infernalEye") {
        if (m.st === 1) { if (m.stT <= 0) {                          // aimed volley
          if (n) { const a = Math.atan2(n.dy, n.dx); for (let k = -1; k <= 1 + (enraged ? 2 : 0); k++) { const aa = a + (k - (enraged ? 1 : 0)) * 0.16; spawn("hellBolt", cx - 4, cy - 4, { vx: Math.cos(aa) * 270, vy: Math.sin(aa) * 270, owner: m.id }); } }
          m.st = 0; m.atk = enraged ? 1.6 : 2.6; } return; }
        if (m.st === 3) { if (m.stT <= 0) { m.st = 4; m.stT = 1.4; m.sweep = (n ? Math.atan2(n.dy, n.dx) : 0) - 0.65; m.fireT = 0; } return; }
        if (m.st === 4) {                                            // sweeping flame beam
          m.sweep += 1.3 * dt / 1.4; m.fireT -= dt;
          if (m.fireT <= 0) { m.fireT = 0.075; spawn("hellBolt", cx - 4 + Math.cos(m.sweep) * 16, cy - 4 + Math.sin(m.sweep) * 16, { vx: Math.cos(m.sweep) * 340, vy: Math.sin(m.sweep) * 340, owner: m.id }); }
          if (m.stT <= 0) { m.st = 0; m.atk = enraged ? 2 : 3.2; }
          return;
        }
        m.atk -= dt * (enraged ? 1.5 : 1);
        if (m.atk <= 0 && n) { if (rng() < 0.55) { m.st = 1; m.stT = 0.55; } else { m.st = 3; m.stT = 0.9; } }
        return;
      }
      // the maw
      if (m.st === 1) {
        if (m.stT <= 0) { m.st = 0; m.atk = enraged ? 2.4 : 3.6; }
        return;
      }
      if (m.st === 5) { if (m.stT <= 0) { m.st = 6; m.stT = 2.2; } return; }
      if (m.st === 6) { if (m.stT <= 0) { m.st = 0; m.atk = 3; } return; }
      m.atk -= dt * (enraged ? 1.4 : 1);
      if (m.atk > 0 || !n) return;
      if (enraged && rng() < 0.45) { m.st = 5; m.stT = 1.1; return; }   // inhale (telegraph), then suction
      m.st = 1; m.stT = 2.6;                                         // open wide and spit leeches
      const have = [...mobs.values()].filter((e) => e.type === "abyssLeech").length;
      for (let i = 0; i < Math.min(enraged ? 3 : 2, 8 - have); i++) spawn("abyssLeech", cx + 10, cy - 5 + i * 6, { force: 1, vx: 200, vy: (i - 1) * 80 });
    }

    // ---------------- shopkeepers (authority only) ----------------
    // Wander around inside their house by day, stay put at night, stop and face anyone who comes to trade.
    function thinkNpc(m, dt) {
      m.vy = Math.min(m.vy + 1200 * dt, 600);
      const hx = m.homeX !== undefined ? (m.homeX + 0.5) * TS : null;
      if (hx !== null && Math.hypot(m.x - hx, m.y - (m.homeY + 1) * TS) > 40 * TS) {   // lost: back home
        m.x = hx - m.w / 2; m.y = (m.homeY + 1) * TS - m.h - 0.01; m.vx = m.vy = 0; return;
      }
      const n = nearest(m, 3.5);
      if (n) { m.vx = 0; m.facing = n.dx > 0 ? 1 : -1; return; }    // someone's here: stop and look at them
      if (m.timer <= 0) {
        m.timer = 1.5 + rng() * 3;
        m.walkSpeed = rng() < 0.55 ? 0 : 32;
        m.dir = rng() < 0.5 ? -1 : 1;
      }
      if (api.isDay() === false && hx !== null) m.walkSpeed = Math.abs(m.x + m.w / 2 - hx) > 6 ? 32 : 0;   // night: stay home
      if (hx !== null) {                                              // keep to the house
        const off = m.x + m.w / 2 - hx;
        if (Math.abs(off) > 5 * TS || (api.isDay() === false && Math.abs(off) > 6)) m.dir = off > 0 ? -1 : 1;
      }
      if (m.blocked && m.onGround) m.dir = -m.dir;
      m.vx = m.dir * (m.walkSpeed || 0);
      if (Math.abs(m.vx) > 1) m.facing = m.vx > 0 ? 1 : -1;
    }

    // ---------------- spawning (authority only) ----------------
    function groundSpot(x, needTop) {
      const w = api.world();
      if (x < 1 || x >= w.W - 1) return null;
      for (let y = Math.max(2, w.surface[x] - 14); y < w.surface[x] + 6; y++) {
        if (api.isSolid(x, y) && !api.isSolid(x, y - 1) && !api.isSolid(x, y - 2) && !api.getWall(x, y - 1)) {
          if (needTop && !Biomes.NATURAL_TOP.has(api.getTile(x, y))) return null;
          return y;
        }
      }
      return null;
    }
    function trySpawnSurface(p, type) {
      const px = Math.floor((p.x + 6) / TS);
      const x = px + (rng() < 0.5 ? -1 : 1) * Math.floor(28 + rng() * 18);
      const y = groundSpot(x, TYPES[type].passive);
      if (y === null) return;
      const t = TYPES[type];
      spawn(type, x * TS + (TS - t.w) / 2, y * TS - t.h - 0.01);
    }
    function trySpawnAir(p, type) {
      const w = api.world();
      const x = Math.floor((p.x + 6) / TS) + (rng() < 0.5 ? -1 : 1) * Math.floor(30 + rng() * 12);
      const y = Math.floor(p.y / TS) - Math.floor(4 + rng() * 8);
      if (x < 1 || x >= w.W - 1 || y < 1 || api.isSolid(x, y) || api.getWall(x, y)) return;
      spawn(type, x * TS, y * TS);
    }
    function trySpawnCave(p, type) {
      const w = api.world(), t = TYPES[type || "skeleton"];
      const px = Math.floor((p.x + 6) / TS), py = Math.floor((p.y + 14) / TS);
      const x = px + (rng() < 0.5 ? -1 : 1) * Math.floor(18 + rng() * 16);
      if (x < 1 || x >= w.W - 1) return;
      for (let y = py - 12; y <= py + 12; y++) {
        if (!api.isSolid(x, y) && !api.isSolid(x, y - 1) && api.isSolid(x, y + 1) && api.getWall(x, y) && y > w.surface[x] + 20 && y < w.hellTop) {
          if (t.fly) spawn(type, x * TS, (y - 3) * TS);
          else spawn(type || "skeleton", x * TS + (TS - t.w) / 2, (y + 1) * TS - t.h - 0.01);
          return;
        }
      }
    }
    // Underworld: open air for flyers, ash floor (not lava) for lava slimes
    function trySpawnHell(p, type) {
      const w = api.world(), t = TYPES[type];
      const px = Math.floor((p.x + 6) / TS), py = Math.floor((p.y + 14) / TS);
      const x = px + (rng() < 0.5 ? -1 : 1) * Math.floor(22 + rng() * 18);
      if (x < 2 || x >= w.W - 2) return;
      if (t.fly) {
        const y = py - Math.floor(rng() * 10);
        if (y < w.hellTop - 4 || solidRect(x * TS, y * TS, t.w, t.h)) return;
        spawn(type, x * TS, y * TS);
        return;
      }
      for (let y = py - 14; y <= py + 14; y++) {
        if (y < w.hellTop) continue;
        if (!api.isSolid(x, y) && !api.isSolid(x, y - 1) && api.isSolid(x, y + 1) && !api.liquidAt(x, y)) {
          spawn(type, x * TS + 1, (y + 1) * TS - t.h - 0.01);
          return;
        }
      }
    }

    function spawning() {
      const players = api.players();
      if (!players.length) return;
      const w = api.world();
      const count = (fn) => { let c = 0; for (const m of mobs.values()) if (fn(TYPES[m.type], m)) c++; return c; };
      const p = players[Math.floor(rng() * players.length)];
      const px = clamp(Math.floor((p.x + 6) / TS), 0, w.W - 1), py = Math.floor((p.y + 14) / TS);
      const nearSurface = py < w.surface[px] + 8;
      const inHell = py >= w.hellTop;
      const day = api.isDay();
      if (inHell) {
        const c = (type) => count((t, m) => m.type === type);
        const r = rng();
        // (fewer at once than before: exploring the Underworld should be tough but fair)
        if (r < 0.16 && c("hellbat") < 3) trySpawnHell(p, "hellbat");
        else if (r < 0.25 && c("fireImp") < 2) trySpawnHell(p, "fireImp");
        else if (r < 0.35 && c("lavaSlime") < 2) trySpawnHell(p, "lavaSlime");
        else if (r < 0.358 && c("boneSerpent") < 1) {
          const sx = p.x + (rng() < 0.5 ? -1 : 1) * 30 * TS, sy = p.y + 10 * TS;
          const s = spawn("boneSerpent", sx, sy, { vx: 0, vy: -150 });
          if (s) s.trail = [];
        }
        return;
      }
      // high in the sky (sky islands): only harpies
      if (py < w.surface[px] - 18) {
        if (count((t) => t.sky) < 4 && rng() < 0.2) trySpawnAir(p, "harpy");
        return;
      }
      // surface: each biome has its own animals and monsters (see biomes.js)
      if (nearSurface) {
        const M = Biomes.at(w, px).mobs;
        const pick = (list) => list[Math.floor(rng() * list.length)];
        const place = (type) => { if (TYPES[type].fly && !TYPES[type].passive) trySpawnAir(p, type); else trySpawnSurface(p, type); };
        const hostiles = count((t, m) => t.hostile && !t.hell && !t.projectile && m.type !== "skeleton");
        if (day && M.passive.length && count((t) => t.passive) < 6 && rng() < 0.3) place(pick(M.passive));
        if (day && M.day.length && hostiles < 4 && rng() < 0.22) place(pick(M.day));
        if (!day && M.night.length && hostiles < 7 && rng() < 0.4) place(pick(M.night));
      }
      const skeletons = count((t, m) => m.type === "skeleton");
      // crystal caverns and mushroom caves have their own monsters (and no skeletons)
      const zone = api.caveZone ? api.caveZone(px, py) : null;
      if (zone) {
        const kinds = TYPE_LIST.filter((k) => TYPES[k].cave === zone);
        if (count((t) => t.cave === zone) < 5 && rng() < 0.3) trySpawnCave(p, kinds[Math.floor(rng() * kinds.length)]);
      } else if (py > w.surface[px] + 25 && skeletons < 5 && rng() < 0.15) trySpawnCave(p);
      for (const [sx, sy] of w.spawners || []) {
        const key = sx + "," + sy;
        if ((spawnerReady.get(key) || 0) > time) continue;
        const d = Math.hypot(sx - px, sy - py);
        if (d > 45 || d < 10) continue;
        let near = 0;
        for (const m of mobs.values()) if (m.type === "skeleton" && Math.hypot(m.x / TS - sx, m.y / TS - sy) < 12) near++;
        if (near >= 2 || skeletons >= 8) continue;
        spawn("skeleton", sx * TS + 2, (sy + 1) * TS - 28.01);
        spawnerReady.set(key, time + 60);
      }
    }

    function despawning() {
      const day = api.isDay();
      const w = api.world();
      for (const [id, m] of mobs) {
        let dmin = Infinity;
        for (const p of api.players()) dmin = Math.min(dmin, Math.hypot(p.x - m.x, p.y - m.y) / TS);
        const t = TYPES[m.type];
        if (t.wallBoss || t.wallPart || t.npc) continue;            // the Abyssal Wall and shopkeepers manage themselves
        if (dmin > 100 || m.y > w.H * TS + 64 || m.y < -200 || m.x < -64 || m.x > w.W * TS + 64) { mobs.delete(id); continue; }
        if (t.passive && !day && dmin > 30) mobs.delete(id);
        if (t.night && day && dmin > 30) mobs.delete(id);
        if (t.hell && !t.projectile && dmin > 70) mobs.delete(id);
      }
    }

    // ---------------- public ----------------
    function update(dt) {
      time += dt;
      const auth = api.isAuthority();
      for (const m of [...mobs.values()]) {
        if (m.hurt > 0) m.hurt -= dt;
        if (TYPES[m.type].slowDeath && m.hp <= 0) m.deathT = (m.deathT || 0) + dt;      // everyone runs the death animation
        if (m.tp > 0) m.tp -= dt;
        if (auth) think(m, dt);
        else {
          m.snapT = (m.snapT || 0) + dt; m.life = (m.life || 0) + dt;
          const t = TYPES[m.type];
          const ext = t.projectile || t.noclip ? 0.35 : 0.2;
          if (m.snapT < ext) { m.tx += m.vx * dt; if (!m.onGround) m.ty += m.vy * dt * (t.fly ? 1 : 0.5); }
          const k = Math.min(1, dt * 12);
          if (Math.hypot(m.tx - m.x, m.ty - m.y) > 120) { m.x = m.tx; m.y = m.ty; } // teleported
          m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k;
        }
        if (TYPES[m.type].segments) {
          const tr = m.trail || (m.trail = []);
          const last = tr[tr.length - 1], cx = m.x + m.w / 2, cy = m.y + m.h / 2;
          if (!last || Math.hypot(cx - last[0], cy - last[1]) > 3) tr.push([cx, cy]);
          if (tr.length > 80) tr.splice(0, tr.length - 80);
        }
        m.walk = Math.abs(m.vx) > 8 ? m.walk + dt * Math.abs(m.vx) / 10 : 0;
      }
      if (auth) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) { spawnTimer = 0.5; spawning(); despawning(); }
      }
    }

    function snapshot() {
      const out = [];
      for (const m of mobs.values()) {
        const e = [m.id, TYPE_LIST.indexOf(m.type), Math.round(m.x), Math.round(m.y), Math.round(m.vx), Math.round(m.vy), Math.ceil(m.hp), m.facing, m.onGround ? 1 : 0];
        if (TYPES[m.type].boss || TYPES[m.type].syncSt) e.push(m.st || 0, m.maxHp);   // bosses (and puppet parts): state + scaled max HP
        out.push(e);
      }
      return out;
    }

    function applySnapshot(list) {
      const seen = new Set();
      for (const [id, ti, x, y, vx, vy, hp, facing, og, st, mh] of list) {
        seen.add(id);
        let m = mobs.get(id);
        if (!m) {
          const type = TYPE_LIST[ti]; const t = TYPES[type];
          if (!t) continue;
          m = { id, type, x, y, w: t.w, h: t.h, hp, maxHp: t.hp, hurt: 0, walk: 0, timer: 0, flee: 0, kbT: 0, lungeCd: 0, flying: 0, dir: facing, trail: [], life: 0 };
          mobs.set(id, m);
        }
        if (hp < m.hp) { m.hurt = 0.2; dmgEvents.push([m, m.hp - hp]); }
        m.tx = x; m.ty = y; m.vx = vx; m.vy = vy; m.hp = hp; m.facing = facing; m.onGround = !!og; m.snapT = 0;
        if (st !== undefined) m.st = st;
        if (mh) m.maxHp = mh;
      }
      for (const id of [...mobs.keys()]) if (!seen.has(id)) mobs.delete(id);
    }

    // Authority: apply a hit. Returns death info when the mob dies.
    function hit(id, dmg, kx, ky) {
      const m = mobs.get(id);
      if (!m) return null;
      const t = TYPES[m.type];
      if (t.boss && emerging()) return null;                         // still climbing out of the ground
      if (t.slowDeath && m.hp <= 0) return null;                     // already dying
      if (m.type === "giantEye" && (m.st === 5 || m.st === 6)) return null;   // transforming / fleeing
      if (m.type === "abyssWall") return null;                       // the wall itself can't be hurt: hit its eyes and maw
      if (t.npc) return null;                                        // shopkeepers can't be hurt
      if (m.type === "abyssMaw" && m.st === 1) dmg = Math.round(dmg * 1.5);   // bonus damage while the maw is open
      if (m.type === "boneColossus" && handsOf(m.id).length) return null;   // smash the hands first
      m.hp -= dmg; m.hurt = 0.2;
      dmgEvents.push([m, dmg]);
      if (!t.projectile) { m.vx = kx * (t.kb || 1); m.vy = ky * (t.kb || 1); m.kbT = t.noclip ? 0.1 : 0.25; }
      if (t.passive) { m.flee = 5; m.dir = kx > 0 ? 1 : -1; if (t.move === "bird") m.flying = 2.5; }
      if (m.hp > 0) return null;
      if (t.slowDeath) { m.hp = 0; m.deathT = 0; m.vx = m.vy = 0; if (m.type === "giantEye" || m.type === "puppeteer") m.st = 7; return null; }   // dies slowly (death animation)
      mobs.delete(id);
      const drops = [];
      for (const [item, a, b, chance] of t.drops) if (rng() < chance) drops.push([item, a + Math.floor(rng() * (b - a + 1))]);
      return { id, type: m.type, x: Math.round(m.x + m.w / 2), y: Math.round(m.y + m.h / 2), drops, lava: t.leavesLava ? 1 : 0 };
    }

    // ---------------- drawing ----------------
    function drawSkeleton(ctx, m) {
      const x = Math.round(m.x), y = Math.round(m.y), f = m.facing;
      const leg = Math.round(Math.sin(m.walk) * 2);
      const bone = "#ece6d4", dark = "#a8a090";
      ctx.fillStyle = bone;
      ctx.fillRect(x + 3, y + 19, 2, 9 - Math.max(0, leg));
      ctx.fillRect(x + 7, y + 19, 2, 9 - Math.max(0, -leg));
      ctx.fillRect(x + 3, y + 17, 6, 2);
      ctx.fillRect(x + 5, y + 9, 2, 9);
      ctx.fillStyle = dark;
      for (let r = 0; r < 3; r++) ctx.fillRect(x + 2, y + 10 + r * 2, 8, 1);
      ctx.fillStyle = bone;
      ctx.fillRect(x + 2, y + 1, 8, 8);
      ctx.fillRect(x + 3, y + 8, 6, 1);
      ctx.fillStyle = "#1a1a22";
      ctx.fillRect(f > 0 ? x + 6 : x + 3, y + 3, 2, 2);
      ctx.fillRect(f > 0 ? x + 9 : x + 1, y + 3, 1, 2);
      ctx.fillStyle = "#ff5040";
      ctx.fillRect(f > 0 ? x + 6 : x + 4, y + 4, 1, 1);
      ctx.fillStyle = bone;
      const reach = m.lungeCd > 1 ? 7 : 4;
      ctx.fillRect(f > 0 ? x + 8 : x + 4 - reach, y + 11, reach, 2);
    }

    // a limb bone stretched between two joints
    function drawBone(ctx, img, ax, ay, bx, by, thick) {
      const len = Math.hypot(bx - ax, by - ay);
      ctx.save();
      ctx.translate(ax, ay); ctx.rotate(Math.atan2(by - ay, bx - ax));
      ctx.drawImage(img, -4, -img.height / 2 * thick, len + 8, img.height * thick);
      ctx.restore();
    }
    // two-bone arm: shoulder -> elbow -> wrist, elbow bending outward (side)
    function armJoint(sx, sy, hx, hy, L1, L2, side) {
      const dx = hx - sx, dy = hy - sy, d = Math.min(Math.hypot(dx, dy), L1 + L2 - 0.01) || 1;
      const a = Math.atan2(dy, dx), cosB = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
      const b = Math.acos(Math.max(-1, Math.min(1, cosB))) * (side > 0 ? -1 : 1);
      return [sx + Math.cos(a + b) * L1, sy + Math.sin(a + b) * L1];
    }
    // The Colossus: spine and ribcage rising out of the floor (pelvis and legs hidden below it),
    // long two-bone arms out to each hand, and the skull with a working jaw and glowing eyes.
    function drawColossus(ctx, images, m) {
      const handsAlive = [...mobs.values()].filter((h) => h.type === "colossusHand");
      const phase = handsAlive.length ? 1 : (m.hp > m.maxHp / 2 ? 2 : 3);
      const dying = m.hp <= 0, dT = m.deathT || 0;
      const quake = dying ? (dT < 2.8 ? (1 - dT / 3) * 3 : 0) : 0;
      const cx = Math.round(m.x + m.w / 2 + (quake ? (Math.random() - 0.5) * quake * 2 : 0)), top = Math.round(m.y);
      if (dying && dT >= 2.8) return;                                // the skull has shattered: only particles are left
      if (dying && dT > 2.1) ctx.globalAlpha = Math.max(0, 1 - (dT - 2.1) / 0.7);
      // the floor under it: skip any rock the skull is passing through, then the first solid tile after open space
      let floor = m.y + m.h + 8 * TS, air = false;
      const ctx0 = Math.floor(cx / TS), bty = Math.floor((m.y + m.h - 1) / TS);
      if ((m.life || 0) < EMERGE && api.isSolid(ctx0, bty)) {        // still underground: the ground surface above it
        let ty = bty; while (ty > bty - 24 && api.isSolid(ctx0, ty - 1)) ty--;
        floor = ty * TS;
      } else for (let ty = Math.floor((m.y + m.h) / TS); ty < Math.floor((m.y + m.h) / TS) + 24; ty++) {
        const sol = api.isSolid(ctx0, ty);
        if (!sol) air = true; else if (air) { floor = ty * TS; break; }
      }
      const neck = top + m.h - 6, ribs = images[phase === 3 ? "colossusRibsOpen" : "colossusRibs"];
      const ribTop = neck + 8, ribX = cx - ribs.width / 2;
      ctx.save();
      ctx.beginPath(); ctx.rect(cx - 400, top - 400, 800, floor - (top - 400)); ctx.clip();   // everything below the floor is hidden
      // spine from the ribcage down into the ground
      const vert = images.colossusVert;
      for (let y = ribTop + ribs.height - 4; y < floor + 30; y += 8) ctx.drawImage(vert, cx - 7 + Math.round(Math.sin(y * 0.05 + time) * 0.6), y);
      // pelvis (mostly buried)
      ctx.fillStyle = "#1e1814"; ctx.fillRect(cx - 19, floor - 3, 38, 12);
      ctx.fillStyle = "#b3a88e"; ctx.fillRect(cx - 18, floor - 2, 36, 10);
      ctx.fillStyle = "#d6cdb4"; ctx.fillRect(cx - 16, floor - 2, 32, 3);
      ctx.drawImage(ribs, ribX, ribTop);
      if (phase === 3) {                                             // glowing core inside the open ribcage
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 8);
        ctx.fillStyle = "#ff4a26"; ctx.fillRect(cx - 4, ribTop + 14, 8, 10);
        ctx.fillStyle = "#ffd0a0"; ctx.fillRect(cx - 2, ribTop + 16, 4, 6);
        ctx.globalAlpha = 1;
      }
      for (let y = neck; y < ribTop + 2; y += 6) ctx.drawImage(vert, cx - 7, y);   // neck
      // arms: shoulder -> elbow -> hand
      const bone = images.colossusBone;
      for (const h of handsAlive) {
        if (Math.hypot(h.x - m.x, h.y - m.y) > 320) continue;
        const side = h.x + h.w / 2 < cx ? -1 : 1;
        const sx = cx + side * (ribs.width / 2 - 4), sy = ribTop + 4;
        const hx = h.x + h.w / 2, hy = h.y + h.h - 2;
        const [ex, ey] = armJoint(sx, sy, hx, hy, 56, 56, side);
        drawBone(ctx, bone, sx, sy, ex, ey, 1.2);
        drawBone(ctx, bone, ex, ey, hx, hy, 1.0);
        ctx.fillStyle = "#1e1814"; ctx.fillRect(Math.round(ex) - 4, Math.round(ey) - 4, 8, 8);
        ctx.fillStyle = "#ece4cf"; ctx.fillRect(Math.round(ex) - 3, Math.round(ey) - 3, 6, 6);
        ctx.fillStyle = "#1e1814"; ctx.fillRect(Math.round(sx) - 5, Math.round(sy) - 5, 10, 10);
        ctx.fillStyle = "#d6cdb4"; ctx.fillRect(Math.round(sx) - 4, Math.round(sy) - 4, 8, 8);
      }
      ctx.save();
      ctx.beginPath(); ctx.rect(cx - 400, top - 400, 800, floor - (top - 400)); ctx.clip();
      // the head: jaw chatters, gapes wide while diving or enraged
      const skull = images.colossusSkull, jaw = images.colossusJaw;
      const gape = dying ? Math.min(16, 4 + dT * 6) : (m.vy > 200 ? 9 : 0) + (phase === 3 ? 5 : 2) + Math.max(0, Math.sin(time * (phase === 3 ? 9 : 3))) * 3;
      const sxk = cx - skull.width / 2, syk = top + m.h - skull.height + 2;
      ctx.drawImage(jaw, cx - jaw.width / 2, syk + 33 + gape);
      ctx.drawImage(skull, sxk, syk);
      // eye glow
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const s of [-1, 1]) {
        const g = ctx.createRadialGradient(cx + s * 9, syk + 21, 0, cx + s * 9, syk + 21, 9);
        const eye = dying ? Math.max(0, 1 - dT / 1.6) : 1;
        g.addColorStop(0, "rgba(255,80,40," + ((phase === 3 ? 0.7 : 0.45) * eye).toFixed(3) + ")"); g.addColorStop(1, "rgba(255,40,20,0)");
        ctx.fillStyle = g; ctx.fillRect(cx + s * 9 - 9, syk + 12, 18, 18);
      }
      ctx.restore();
      ctx.restore();
      ctx.restore();
      // rubble where it bursts out of the ground
      ctx.fillStyle = "#4a443c";
      for (let k = -4; k <= 4; k++) ctx.fillRect(cx + k * 6 - 2, floor - 2 - ((k * 7 + 3) % 3), 4, 3);
    }
    // Eye King: turns its pupil toward the nearest player (or along its dash), motion trail while dashing,
    // a red glow + aim line before a dash, a growing charge at the pupil before the eye-beam,
    // a spin + flash when it transforms, and cracks / shaking / a burst when it dies.
    const lerpAngle = (a, b, k) => a + (((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;
    function drawEye(ctx, images, m) {
      const dying = m.hp <= 0, dT = m.deathT || 0;
      if (dying && dT >= 2.4) return;                              // burst: only particles left
      const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
      let target = null, best = Infinity;
      for (const p of api.players()) { const d = Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy); if (d < best) { best = d; target = p; } }
      let want = target ? Math.atan2(target.y + target.h / 2 - cy, target.x + target.w / 2 - cx) : (m.drawA || 0);
      if (m.st === 2 || Math.hypot(m.vx, m.vy) > 380) want = Math.atan2(m.vy, m.vx);
      m.drawA = m.drawA === undefined ? want : lerpAngle(m.drawA, want, 0.18);
      let a = m.drawA;
      if (m.st === 5) { m.spin = (m.spin || 0) + 0.55; a += m.spin; }
      if (dying) a += dT * dT * 2.2;
      const enraged = m.hp <= m.maxHp / 2 && !(m.st === 5 && (m.spin || 0) < 25);
      const img = images[enraged ? "giantEyeMaw" : "giantEye"];
      const shake = dying ? (Math.random() - 0.5) * 4 * Math.min(1, dT) : 0;
      // motion trail during dashes
      const sp = Math.hypot(m.vx, m.vy);
      if (sp > 300 && !dying) {
        for (let k = 4; k >= 1; k--) {
          ctx.globalAlpha = 0.07 * (5 - k);
          drawRotated(ctx, img, cx - m.vx * 0.025 * k, cy - m.vy * 0.025 * k, a);
        }
        ctx.globalAlpha = 1;
      }
      // telegraphs
      if (m.st === 1 && target) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const pulse = 0.35 + 0.25 * Math.sin(time * 30);
        const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 34);
        g.addColorStop(0, "rgba(255,40,40," + pulse.toFixed(2) + ")"); g.addColorStop(1, "rgba(255,0,0,0)");
        ctx.fillStyle = g; ctx.fillRect(cx - 34, cy - 34, 68, 68);
        ctx.restore();
        ctx.save(); ctx.strokeStyle = "rgba(255,60,60,0.55)"; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(m.drawA) * 160, cy + Math.sin(m.drawA) * 160); ctx.stroke();
        ctx.restore();
      }
      if (dying) ctx.globalAlpha = Math.max(0.2, 1 - dT / 2.6);
      drawRotated(ctx, img, cx + shake, cy + shake * 0.6, a);
      ctx.globalAlpha = 1;
      if (m.st === 3 || m.st === 4) {                               // charging / firing eye-beam at the pupil
        const fx = cx + Math.cos(a) * 18, fy = cy + Math.sin(a) * 18, r = m.st === 3 ? 4 + Math.sin(time * 25) * 2 + 4 : 7;
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r * 2);
        g.addColorStop(0, "rgba(255,240,240,0.9)"); g.addColorStop(0.4, "rgba(255,60,60,0.7)"); g.addColorStop(1, "rgba(255,0,0,0)");
        ctx.fillStyle = g; ctx.fillRect(fx - r * 2, fy - r * 2, r * 4, r * 4);
        ctx.restore();
      }
      if (m.st === 5) {                                             // transformation flash
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.4 + 0.4 * Math.abs(Math.sin(time * 12));
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      if (dying) {                                                  // cracks spreading over it
        ctx.strokeStyle = "#5a0010"; ctx.lineWidth = 1;
        const cracks = Math.min(8, Math.floor(dT * 4));
        for (let k = 0; k < cracks; k++) {
          const ca = k * 2.39 + m.id, len = 6 + (k % 3) * 5;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(ca) * 6, cy + Math.sin(ca) * 6);
          ctx.lineTo(cx + Math.cos(ca + 0.3) * (6 + len), cy + Math.sin(ca + 0.3) * (6 + len)); ctx.stroke();
        }
      }
    }
    // the Abyssal Wall: a towering mass of flesh across the whole corridor (everything behind it is flesh too),
    // teeth along its front, writhing tendrils (longer when enraged); it rises out of the pit and sinks on death
    // the Abyssal Wall: one creature. A dark mass of flesh fills the corridor behind it; its body is a single
    // pixel sprite with the eye sockets and the mouth built in (they're drawn by drawWallPart into those spots).
    function drawWall(ctx, images, m) {
      const s = api.world().sanctum, A = window.WallArt;
      if (!s || !A) return;
      const top = s.top * TS, fl = s.floor * TS, ax0 = s.x0 * TS, front = Math.round(m.x + m.w);
      const parts = [...mobs.values()].filter((p) => TYPES[p.type].wallPart);
      const total = parts.reduce((a, p) => a + Math.max(0, p.hp), 0), enraged = m.maxHp > 1 && total < 0.3 * m.maxHp;
      const dying = m.hp <= 0, dT = m.deathT || 0, t = time;
      const by = Math.round(m.y), v = lastView || { x0: ax0, x1: front + 200, y0: top, y1: fl };
      const body = images[enraged ? "wallBodyEnraged" : "wallBody"], mass = images.fleshMass;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.beginPath(); ctx.rect(ax0, top, (s.x1 + 1) * TS - ax0, fl - top); ctx.clip();
      if (dying) { ctx.globalAlpha = Math.max(0, 1 - dT / WALL_DEATH); ctx.translate(Math.round((Math.random() - 0.5) * 4), 0); }
      // the mass behind it, slowly heaving (only the tiles on screen)
      const heave = Math.floor(t * 5) % 32, bx = front - A.EDGE;
      const mx0 = Math.max(ax0, Math.floor((v.x0 - 32) / 32) * 32), mx1 = Math.min(bx + 24, v.x1 + 32);
      for (let x = mx0; x < mx1; x += 32) for (let y = by - 32 + ((heave + (x >> 5) * 13) % 32); y < fl; y += 32) {
        if (y + 32 < v.y0 || y > v.y1) continue;
        ctx.drawImage(mass, x, y);
      }
      // the body, breathing: it sways a pixel or two
      const sway = Math.round(Math.sin(t * 1.7));
      ctx.drawImage(body, bx + sway, by);
      ctx.restore();
    }
    // pixel-round clip (no smooth edges): a circle of 1px rows
    function pixelCircle(ctx, cx, cy, r) {
      ctx.beginPath();
      for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); ctx.rect(cx - w, cy + dy, w * 2 + 1, 1); }
    }
    function drawWallPart(ctx, images, m) {
      const cx = Math.round(m.x + m.w / 2), cy = Math.round(m.y + m.h / 2);
      ctx.imageSmoothingEnabled = false;
      if (m.type === "infernalEye") {
        // the eyeball turns inside its socket; lids blink, and open wide (glowing) before an attack
        let target = null, best = Infinity;
        for (const p of api.players()) { const d = Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy); if (d < best) { best = d; target = p; } }
        const want = target ? Math.atan2(target.y + target.h / 2 - cy, target.x + target.w / 2 - cx) : 0;
        m.drawA = m.drawA === undefined ? want : lerpAngle(m.drawA, want, 0.15);
        const r = 13, alert = m.st === 1 || m.st === 3 || m.st === 4;
        const blink = !alert && ((time + m.id * 0.37) % 4.2) < 0.14;
        const open = blink ? 0 : alert ? 1 : 0.72;
        ctx.save();
        pixelCircle(ctx, cx, cy, r); ctx.clip();
        ctx.translate(cx, cy); ctx.rotate(m.drawA);
        ctx.drawImage(images.infernalEye, -15, -15, 30, 30);
        ctx.restore();
        ctx.save();
        pixelCircle(ctx, cx, cy, r); ctx.clip();
        // eyelids: flesh closing in from the top and bottom
        const lid = Math.round(r * (1 - open));
        for (let row = 0; row <= lid; row++) {
          ctx.fillStyle = row === lid ? "#2a060c" : (row % 3 === 0 ? "#88202a" : "#a83038");
          ctx.fillRect(cx - r, cy - r + row, r * 2 + 1, 1);
          ctx.fillRect(cx - r, cy + r - row, r * 2 + 1, 1);
        }
        ctx.restore();
        if (alert) {                                                 // a hot glow before it fires
          ctx.save(); ctx.globalCompositeOperation = "lighter";
          const a = 0.3 + 0.25 * Math.sin(time * 26);
          ctx.fillStyle = "rgba(255,120,40," + a.toFixed(2) + ")";
          pixelCircle(ctx, cx, cy, r + 3); ctx.fill();
          ctx.restore();
        }
        return;
      }
      // the mouth: lips part to show the throat and fangs (wide when spitting leeches or inhaling)
      const frame = m.st === 6 || m.st === 1 ? 2 : m.st === 5 ? (Math.floor(time * 12) % 2 ? 1 : 2) : 0;
      const img = images["wallMouth" + frame];
      ctx.drawImage(img, cx - img.width / 2, cy - img.height / 2);
      if (m.st === 6 || m.st === 5) {                                // suction: pixel dust streaming in
        for (let k = 0; k < 16; k++) {
          const ph = ((time * 1.6 + k * 0.137) % 1), rr = 96 * (1 - ph), a = -0.9 + (k * 0.618 % 1) * 1.8;
          ctx.fillStyle = k % 2 ? "#ff8a5a" : "#ffd0a0";
          ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 2, 2);
        }
      }
    }
    function drawHand(ctx, images, m) {
      const hx = Math.floor((m.x + m.w / 2) / TS), hb = Math.floor((m.y + m.h - 1) / TS);
      if (api.isSolid(hx, hb)) {                                     // (partly) inside the ground: hide what's below its surface
        let ty = hb; while (ty > hb - 8 && api.isSolid(hx, ty - 1)) ty--;
        ctx.beginPath(); ctx.rect(m.x - 40, m.y - 80, m.w + 80, ty * TS - (m.y - 80)); ctx.clip();
      }
      const img = Math.abs(m.vy) > 250 || Math.abs(m.vx) > 300 ? images.colossusFist : images.colossusHand;
      ctx.translate(Math.round(m.x + m.w / 2), Math.round(m.y + m.h / 2));
      if (m.facing < 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
    }

    function drawRotated(ctx, img, cx, cy, a) {
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy));
      ctx.rotate(a);
      if (Math.cos(a) < 0) ctx.scale(1, -1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }

    let FILTER = null;                                              // canvas filters supported? (checked once)
    let lastView = null;
    function draw(ctx, images, view) {
      lastView = view;
      if (FILTER === null) FILTER = typeof ctx.filter === "string";
      const first = (m) => (m.type === "boneColossus" || m.type === "abyssWall" || m.type === "puppeteer" ? 1 : 0);
      const order = [...mobs.values()].sort((a, b) => first(b) - first(a));
      for (const m of order) {
        const t = TYPES[m.type];
        if (view && (m.x < view.x0 - 200 || m.x > view.x1 + 200 || m.y < view.y0 - 200 || m.y > view.y1 + 200)) continue;
        ctx.save();
        if (m.hurt > 0) {                                           // hit flash: white, then a red tint
          if (FILTER) ctx.filter = m.hurt > 0.1 ? "brightness(2.6) saturate(0.3)" : "sepia(1) saturate(5) hue-rotate(-40deg) brightness(1.15)";
          else ctx.globalAlpha = 0.5;
        }
        if (m.tp > 0) ctx.globalAlpha = 1 - m.tp / 0.4 * 0.8;
        if (t.npc) { if (api.drawNpc) api.drawNpc(ctx, m); ctx.restore(); continue; }
        if (m.type === "shadowCopy") { if (api.drawShadow) api.drawShadow(ctx, m); ctx.restore(); drawBar(ctx, m, t); continue; }
        if (m.type === "puppeteer") { drawPuppeteer(ctx, images, m); ctx.restore(); continue; }
        if (t.boss) { if (m.type === "abyssWall") drawWall(ctx, images, m); else if (t.wallPart) drawWallPart(ctx, images, m); else if (m.type === "giantEye") drawEye(ctx, images, m); else if (m.type === "boneColossus") drawColossus(ctx, images, m); else drawHand(ctx, images, m); ctx.restore(); continue; }
        if (m.type === "skeleton" && !images.skeleton) drawSkeleton(ctx, m);
        else if (t.segments) {
          const pts = segmentPoints(m);
          let px = m.x + m.w / 2, py = m.y + m.h / 2;
          const body = images.serpentBody;
          for (let i = pts.length - 1; i >= 0; i--) {
            const [sx, sy] = pts[i];
            const [nx, ny] = i > 0 ? pts[i - 1] : [px, py];
            drawRotated(ctx, body, sx, sy, Math.atan2(ny - sy, nx - sx));
          }
          drawRotated(ctx, images[t.sprite], px, py, Math.atan2(m.vy || 0, m.vx || m.facing));
        } else {
          const img = images[t.sprite];
          const iw = img.width, ih = img.height;
          if (t.draw === "rot") {
            drawRotated(ctx, img, m.x + m.w / 2, m.y + m.h / 2, Math.atan2(m.vy || 0, m.vx || m.facing));
          } else if (t.draw === "flap") {
            ctx.translate(Math.round(m.x + m.w / 2), Math.round(m.y + m.h / 2));
            if (m.facing < 0) ctx.scale(-1, 1);
            const flap = m.type === "fireImp" ? 1 : 0.75 + Math.abs(Math.sin(time * (m.type === "vulture" ? 7 : 16) + m.id)) * 0.35;
            ctx.scale(1, flap);
            ctx.drawImage(img, -iw / 2, -ih / 2 + (m.type === "fireImp" ? Math.sin(time * 4 + m.id) : 0));
          } else {
            ctx.translate(Math.round(m.x + m.w / 2), Math.round(m.y + m.h));
            if (m.facing < 0) ctx.scale(-1, 1);
            if (t.ai === "slime") ctx.scale(m.onGround ? 1.12 : 0.9, m.onGround ? 0.88 : 1.12);
            ctx.drawImage(img, -iw / 2, -ih, iw, ih);
          }
        }
        ctx.restore();
        drawBar(ctx, m, t);
      }
    }
    function drawBar(ctx, m, t) {
      if (m.hp < m.maxHp && !t.projectile) {
        const bw = t.segments ? 30 : 16;
        const bx = Math.round(m.x + m.w / 2 - bw / 2), by = Math.round(m.y - 5);
        ctx.fillStyle = "#300"; ctx.fillRect(bx, by, bw, 2);
        ctx.fillStyle = t.passive ? "#6c6" : "#e33"; ctx.fillRect(bx, by, bw * Math.max(0, m.hp) / m.maxHp, 2);
      }
    }
    // the Puppeteer: strings from its control bar to each knot and each shadow copy, then the body
    function drawPuppeteer(ctx, images, m) {
      const img = images.puppeteer, dying = m.hp <= 0, stunned = m.st === 5;
      const cx = m.x + m.w / 2, barY = m.y + 3;
      const ends = [m.x + 3, m.x + m.w - 3];
      if (!dying) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = stunned ? "rgba(230,220,255,0.25)" : "rgba(235,228,255,0.75)";
        for (const x of mobs.values()) {
          if (x.type !== "puppetString" && x.type !== "shadowCopy") continue;
          const knot = x.type === "puppetString", tx = x.x + x.w / 2, ty = knot ? x.y + 2 : x.y + 2;
          if (!knot && (x.st & 4)) continue;                     // limp copies: strings slack (not drawn)
          const sx = knot ? (tx < cx ? ends[0] : ends[1]) : cx;
          ctx.beginPath(); ctx.moveTo(sx, barY);
          ctx.quadraticCurveTo((sx + tx) / 2 + Math.sin(time * 2 + x.id) * 6, (barY + ty) / 2 + 10, tx, ty);
          ctx.stroke();
        }
      }
      ctx.translate(Math.round(cx), Math.round(m.y + m.h / 2));
      if (dying) { const k = Math.min(1, (m.deathT || 0) / PUP_DEATH); ctx.rotate(k * 0.5 * (m.facing || 1)); ctx.globalAlpha = 1 - k * 0.8; }
      else if (stunned) ctx.rotate(Math.sin(time * 3) * 0.18);
      else if (m.st === 2) ctx.translate(Math.sin(time * 60) * 1.5, 0);   // dive wind-up: shaking
      else ctx.rotate(Math.sin(time * 1.4) * 0.04);
      if (m.facing < 0) ctx.scale(-1, 1);
      if (img) ctx.drawImage(img, -img.width / 2, -img.height / 2);
      if (stunned) {                                                // dizzy sparks above its head
        for (let i = 0; i < 4; i++) {
          const a = time * 4 + i * Math.PI / 2;
          ctx.fillStyle = i % 2 ? "#ffe46a" : "#ffffff";
          ctx.fillRect(Math.round(Math.cos(a) * 14) - 1, Math.round(-m.h / 2 - 6 + Math.sin(a) * 4), 2, 2);
        }
      }
    }

    return {
      mobs, update, snapshot, applySnapshot, hit, draw, spawn, summonColossus, emerging, summonEye, eyeAlive, summonAbyssWall, wallAlive,
      summonPuppeteer, puppeteer,
      remove: (id) => mobs.delete(id),
      takeDamageEvents: () => dmgEvents.splice(0, dmgEvents.length),
      all: () => mobs.values()
    };
  }

  window.Mobs = { TYPES, TYPE_LIST, create, boxes, segmentPoints };
})();
