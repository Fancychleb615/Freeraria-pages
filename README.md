# Freeraria (test build)

A 2D side-scrolling sandbox prototype: a 400×180 seeded world with background walls,
mining, hammers, building, crafting, lighting, armor, accessories, a day/night cycle,
mobs, mineshafts with loot, PvP and online rooms for up to 5 players (Photon Realtime). It runs as a plain static site on GitHub Pages, with no server of its own.

## Play
- **Solo Offline Test**: starts at once.
- **Create Room**: host a world (optional seed). Click the room code in the top-right corner to copy it.
- **Join Room**: type the host's room code. The host sends the seed plus every block and wall edit so far.

## Controls
| Key | Action |
| --- | --- |
| A / D | move |
| W / Space | jump (hold for higher) · double jump with the Cloud Charm |
| S | drop through platforms |
| W / S on a rope | climb (Space jumps off) |
| 1–0 / mouse wheel | pick hotbar slot |
| Left click | use the held item: swing a pickaxe, hammer or sword (all of them hit mobs) · place a block or wall · throw · drink/eat · equip armor or accessories |
| Right click | open a chest · place a block/wall (uses your last placeable when holding a tool) |
| E | inventory, equipment and crafting |
| H | quick-heal with a Healing Potion |
| Esc | settings (PvP toggle, zoom, testing tools, skip to day/night) |
| + / - | zoom · R = unstuck (back to spawn) |

## How things work
- **Two layers.** Blocks sit in front; background walls sit behind and are drawn darker.
  Underground has natural dirt and stone walls. Cabins and shrines have plank, log or brick walls.
- **Pickaxes** mine blocks only. **Hammers** break walls only, and only when no solid block is in front.
- **Light.** Sunlight falls straight down through open space (no block and no wall). Underground
  is dark unless lit by torches, a furnace, a held torch or lantern, a thrown glowstick or a bomb flash.
  Hammering away walls under an open shaft lets daylight in. Every player has a faint glow.
- **Progression:** you start with a wooden pickaxe, sword, hammer and 15 torches.
  Wood → workbench → furnace → smelt iron ore → anvil → iron gear → gold ore
  (needs the iron pickaxe) → gold gear. Nothing above wood is given at the start.
- **Structures:** exactly one starter house per world, next to spawn. Deep underground there are up to 3
  stone-brick shrines (torches, ores and a free anvil) and 3 **mineshafts**: timber-framed corridors with
  log walls, torches, chests, and rope shafts down to side rooms. Settings → *Build a test cabin* places a cabin next to you.
- **Chests:** right-click (or hit with a pickaxe) to open. Loot is rolled from the world seed plus the chest
  position, so it's the same for every player. Whoever opens a chest first gets the loot (torches, bars,
  potions, bombs, ores, sometimes an accessory or iron tool).
- **Day and night:** a full day lasts 10 minutes (14 in-game hours of day, 10 of night). The HUD clock shows
  Day or Night. At night the sky darkens, stars and the moon come out, and sunlight drops to moonlight.
  The host's clock is the room's clock. Settings → *Skip to night / Skip to day* for testing.
- **Mobs:**
  - **Day, on surface grass:** bunnies, birds and sheep wander, then flee when you get close or hit them.
    They drop meat (eat to heal 20), feathers, and wool plus meat.
  - **Night, on the surface:** slimes hop at you and drop gel. Wandering eyes fly at you through open air,
    overshoot and swoop back, and drop lenses. Both deal contact damage.
  - **Underground (deep caves and mineshafts):** skeletons patrol, chase you when you're near, jump over
    obstacles and lunge. They drop bones, sometimes torches, iron bars or a rare accessory.
  - **Multiplayer:** the room's host runs all mob AI and spawning and sends positions about 10 times a second.
    Hits go to the host, the host decides kills, and the drops go to whoever landed the killing blow.
    Each player's own game handles contact damage to that player, so hits feel immediate.
- **Accessories (5 slots):** equip in the inventory or left-click one in the hotbar. Each kind counts once.
  | Accessory | Effect | Get it |
  | --- | --- | --- |
  | Swift Boots | +35% run speed (red shoes) | anvil: 10 iron bars + 3 mushrooms · chests |
  | Spring Boots | jump ~50% higher (green shoes) | anvil: 4 iron bars + 6 wool + 10 gel · chests |
  | Cloud Charm | double jump | anvil: 6 gold bars + 8 feathers · chests |
  | Regen Band | +1.5 HP/s | anvil: 3 gold bars + 6 mushrooms + 3 meat · chests · skeletons (rare) |
  | Miner's Charm | swing 25% faster, +1.5 tiles reach, head lamp | anvil: 6 iron bars + 2 lenses + 5 torches · chests |
  | Guardian Shield | +4 defense, 70% less knockback (shield on your back) | anvil: 10 iron bars + 8 bones · chests · skeletons (rare) |
- **Health and PvP:** 100 HP, slow regeneration, and armor defense reduces damage. PvP only hits players who
  also turned it on in Settings (their name shows red). You respawn 5 seconds after dying.

## Recipes (summary)
| Station | Makes |
| --- | --- |
| by hand | Torch ×4 (or ×8 with gel), Wood Plank ×2, Workbench |
| Workbench | Platforms, Door, Rope, Log/Plank/Dirt/Stone/Brick walls, Stone Brick, wooden tools, Healing Potion (2 mushrooms), Glowsticks, Furnace, Anvil (5 iron bars) |
| Furnace | Iron Bar (3 ore), Gold Bar (4 ore) |
| Anvil | Iron Pickaxe/Sword/Hammer, Iron armor, Lantern, Bombs, Throwing Knives, Gold Pickaxe/Sword, Gold armor, all accessories |

The full list with amounts is in `items.js` (`RECIPES`) and in the in-game crafting panel.

## Replacing generated sprites with your own PNGs
Your textures in `assets/` are used as they are. Every other sprite is drawn in code (`sprites.js`).
To replace one, add a 16×16 PNG with the exact name below to `assets/` and push. It's picked up automatically.
Tools should point the same way as `wood picaxe.png`: handle bottom-left, head top-right.

| Sprite | File in `assets/` |
| --- | --- |
| Gold Pickaxe | `GoldPicaxe.png` |
| Wooden Sword | `wood sword.png` (or `sword.png`, `WoodSword.png`) |
| Iron Sword / Gold Sword | `IronSword.png` / `GoldSword.png` |
| Wooden Hammer / Iron Hammer | `WoodHammer.png` / `IronHammer.png` |
| Iron Ore / Gold Ore | `IronOre.png` / `GoldOre.png` |
| Iron Bar / Gold Bar | `IronBar.png` / `GoldBar.png` |
| Wood Plank / Stone Brick | `WoodPlank.png` / `StoneBrick.png` |
| Platform / Rope / Torch | `Platform.png` / `Rope.png` / `Torch.png` |
| Mushroom | `Mushroom.png` |
| Workbench / Furnace / Anvil | `Workbench.png` / `Furnace.png` / `Anvil.png` |
| Dirt / Stone / Log / Plank / Brick wall | `DirtWall.png` / `StoneWall.png` / `WoodWall.png` / `PlankWall.png` / `StoneBrickWall.png` (drawn darker automatically) |
| Iron armor | `IronHelmet.png`, `IronChestplate.png`, `IronLeggings.png` |
| Gold armor | `GoldHelmet.png`, `GoldChestplate.png`, `GoldLeggings.png` |
| Healing Potion / Lantern / Glowstick | `HealingPotion.png` / `Lantern.png` / `Glowstick.png` |
| Bomb / Throwing Knife | `Bomb.png` / `ThrowingKnife.png` |
| Cloud Charm / Swift Boots | `CloudCharm.png` / `SwiftBoots.png` |
| Spring Boots / Regen Band | `SpringBoots.png` / `RegenBand.png` |
| Miner's Charm / Guardian Shield | `MinersCharm.png` / `GuardianShield.png` |
| Chest (closed / open) | `Chest.png` / `ChestOpen.png` |
| Timber Beam (mineshaft support) | `TimberBeam.png` |
| Raw Meat / Feather / Wool | `RawMeat.png` / `Feather.png` / `Wool.png` |
| Gel / Lens / Bone | `Gel.png` / `Lens.png` / `Bone.png` |
| Bunny / Bird / Slime | `Bunny.png` / `Bird.png` / `Slime.png` (16×16, facing right) |
| Sheep | `Sheep.png` (24×16, facing right) |
| Wandering Eye | `WanderingEye.png` (16×16, looking right, it rotates toward where it flies) |
| Skeleton | `Skeleton.png` (12×28 or 16×32, facing right; drawn in code if missing) |

The browser console also prints this table on every load. The 404 errors you see there for these names are
expected: the game checks for each override and uses the drawn sprite when it isn't there.
Armor worn on the player is drawn as colored plates (iron = silver, gold = yellow), and the PNGs are used for icons.

## Files
- `index.html`: page, HUD, panels, Photon SDK loader (bump the `?v=` numbers on every update)
- `config.js`: Photon `APP_ID`, `APP_VERSION`, `REGION`, `MAX_PLAYERS`
- `items.js`: tiles, walls, items, recipes, starting inventory
- `sprites.js`: generated pixel art and the override list
- `assets.js`: loads your PNGs, overrides and generated sprites
- `worldGen.js`: seeded world (terrain, walls, caves, ores, trees, mushrooms, the starter house, shrines, mineshafts, chest positions, skeleton spawn points, chest loot seeds)
- `lighting.js`: sunlight, light sources and the soft darkness overlay
- `mobs.js`: mob types, AI, spawning/despawning, snapshots, drawing
- `network.js`: Photon rooms and events (block/wall edits, swings, damage, thrown items, mob snapshots/hits/deaths, time of day)
- `ui.js`: hotbar, inventory, equipment, crafting, settings, room code
- `game.js`: player, physics, items, accessories, combat, day/night, chests, rendering (this is the main file)

## Test locally
Serve the folder (browsers block some features on `file://`):

```
python -m http.server 8000
```

Open http://localhost:8000. For multiplayer, open it in two tabs: create a room in one and join from the other.

## Deploy to GitHub Pages
1. Bump the `?v=` numbers in `index.html` (for example `?v=4` → `?v=5`) so players get the new files.
2. If you changed what goes over the network, bump `APP_VERSION` in `config.js`.
3. Commit and push to `main`. Pages serves the repo root at https://fancychleb615.github.io/Freeraria-pages/ within a few minutes.
