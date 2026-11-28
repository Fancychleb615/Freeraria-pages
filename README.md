# Freeraria (test build)

A 2D side-scrolling sandbox prototype: a 400×180 seeded world with background walls,
mining, hammers, building, crafting, lighting, armor, PvP and online rooms for up to
5 players (Photon Realtime). It runs as a plain static site on GitHub Pages, with no server of its own.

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
| Left click | use the held item: swing a pickaxe, hammer or sword · place a block or wall · throw · drink · equip armor |
| Right click | place a block/wall (uses your last placeable when holding a tool) |
| E | inventory, equipment and crafting |
| H | quick-heal with a Healing Potion |
| Esc | settings (PvP toggle, zoom, testing tools) |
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
- **Structures:** a starter cabin next to spawn, 3 more cabins on the surface, and up to 4 stone-brick
  shrines deep underground (torches, ores and a free anvil). Settings → *Build a test cabin* places one next to you.
- **Health and PvP:** 100 HP, slow regeneration, and armor defense reduces damage. PvP only hits players who
  also turned it on in Settings (their name shows red). You respawn 5 seconds after dying.

## Recipes (summary)
| Station | Makes |
| --- | --- |
| by hand | Torch ×4, Wood Plank ×2, Workbench |
| Workbench | Platforms, Door, Rope, Log/Plank/Dirt/Stone/Brick walls, Stone Brick, wooden tools, Healing Potion (2 mushrooms), Glowsticks, Furnace, Anvil (5 iron bars) |
| Furnace | Iron Bar (3 ore), Gold Bar (4 ore) |
| Anvil | Iron Pickaxe/Sword/Hammer, Iron armor, Lantern, Bombs, Throwing Knives, Swift Boots, Gold Pickaxe/Sword, Gold armor, Cloud Charm |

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

The browser console also prints this table on every load. The 404 errors you see there for these names are
expected: the game checks for each override and uses the drawn sprite when it isn't there.
Armor worn on the player is drawn as colored plates (iron = silver, gold = yellow), and the PNGs are used for icons.

## Files
- `index.html`: page, HUD, panels, Photon SDK loader (bump the `?v=` numbers on every update)
- `config.js`: Photon `APP_ID`, `APP_VERSION`, `REGION`, `MAX_PLAYERS`
- `items.js`: tiles, walls, items, recipes, starting inventory
- `sprites.js`: generated pixel art and the override list
- `assets.js`: loads your PNGs, overrides and generated sprites
- `worldGen.js`: seeded world (terrain, walls, caves, ores, trees, mushrooms, cabins, shrines)
- `lighting.js`: sunlight, light sources and the soft darkness overlay
- `network.js`: Photon rooms and events (block/wall edits, swings, damage, thrown items)
- `ui.js`: hotbar, inventory, equipment, crafting, settings, room code
- `game.js`: player, physics, items, combat, rendering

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
