// Accessories (5 slots) and armor set bonuses.
// The game asks this module what the equipped gear does; nothing here touches the world.
(function () {
  // id -> { name, effect, text }
  const LIST = {
    cloudCharm:    { name: "Cloud Charm",     effect: "doubleJump", text: "jump again in mid-air" },
    swiftBoots:    { name: "Swift Boots",     effect: "speed",      text: "+35% run speed" },
    springBoots:   { name: "Spring Boots",    effect: "jump",       text: "jump about 50% higher" },
    regenBand:     { name: "Regen Band",      effect: "regen",      text: "regenerate 1.5 HP per second" },
    minerCharm:    { name: "Miner's Charm",   effect: "miner",      text: "mine/swing 20% faster, +1.5 tiles reach, small light" },
    shieldCharm:   { name: "Guardian Shield", effect: "shield",     text: "+4 defense, much less knockback" },
    obsidianSkull: { name: "Obsidian Skull",  effect: "fireproof",  text: "never catch fire · lava hurts half as much" },
    lavaCharm:     { name: "Lava Charm",      effect: "lavaWalk",   text: "7 seconds of full lava immunity (refills out of lava)" },
    spelunkerCharm:{ name: "Spelunker Charm", effect: "spelunker",  text: "ores, crystals and chests nearby glow through the dark" }
  };

  // full-set bonuses: def = extra defense, dmg = damage multiplier, speed = run speed multiplier
  const SETS = {
    cactus:  { def: 1, thorns: 6,              text: "+1 defense, enemies that touch you take 6 damage" },
    copper:  { def: 1,                         text: "+1 defense" },
    iron:    { def: 2,                         text: "+2 defense" },
    silver:  { def: 2, speed: 1.1,             text: "+2 defense, +10% run speed" },
    gold:    { def: 3, dmg: 1.1,               text: "+3 defense, +10% damage" },
    mythril: { def: 4, dmg: 1.15, speed: 1.08, text: "+4 defense, +15% damage, +8% run speed" },
    bonewarden: { def: 4, dmg: 1.15, text: "+4 defense, +15% damage" },
    eyeforged:  { def: 5, dmg: 1.18, speed: 1.1, text: "+5 defense, +18% damage, +10% run speed" },
    molten:  { def: 6, dmg: 1.25, fireproof: 1, text: "+6 defense, +25% damage, never catch fire" }
  };

  // armor material colors [main, light, dark] used to draw armor on players
  const ARMOR_PAL = {
    cactus:  ["#4a9a3a", "#8ad06a", "#2a5a22"],
    copper:  ["#d9733a", "#f6b07a", "#8a3e1a"],
    iron:    ["#b4bac4", "#eef1f6", "#666d79"],
    silver:  ["#d8dde6", "#ffffff", "#8a93a3"],
    gold:    ["#f0bf2e", "#fff1a6", "#a57510"],
    mythril: ["#3fd0b0", "#b6fff0", "#187a66"],
    bonewarden: ["#e6dec8", "#fffaf0", "#8f846c"],
    eyeforged:  ["#a8203a", "#ff8a9a", "#4a0a18"],
    molten:  ["#e0482a", "#ffb04a", "#7a1a10"]
  };

  // mats: [headMat, chestMat, legsMat] ('' when empty)
  function setOf(mats) { return mats[0] && mats[0] === mats[1] && mats[1] === mats[2] ? SETS[mats[0]] : null; }

  window.Accessories = { LIST, SETS, ARMOR_PAL, setOf, IDS: Object.keys(LIST) };
})();
