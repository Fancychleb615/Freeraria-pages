# Freeraria (test build)

A 2D side-scrolling sandbox prototype: a **1000×300** seeded world with background walls, mining,
hammers, building, crafting, lighting, six ore tiers with armor sets, melee/ranged/magic weapons,
climbable chains, accessories, a day/night cycle, mobs, surface and underground structures with loot,
and an **Underworld** at the bottom with flowing lava, hell enemies and shadow chests. Online rooms hold
up to 5 players (Photon Realtime). It runs as a plain static site on GitHub Pages, with no server of its own.

## Play
- **Solo Offline Test**: starts at once.
- **Create Room**: host a world (optional seed). Click the room code in the top-right corner to copy it.
- **Join Room**: type the host's room code. The host sends the seed plus every block, wall and lava change so far.

## Controls
| Key | Action |
| --- | --- |
| A / D | move |
| W / Space | jump (hold for higher) · double jump with the Cloud Charm |
| S | drop through platforms |
| W / S on a rope or chain | climb (Space jumps off, A/D + Space jumps sideways). You can swing and shoot while hanging |
| 1–0 / mouse wheel | pick hotbar slot |
| Left click | use the held item: swing/thrust, shoot a bow (needs arrows), cast a staff (uses mana), throw a boomerang, place a block or wall, throw, drink/eat, equip |
| Right click | open a chest · place a block/wall (uses your last placeable when holding a tool) |
| E | inventory, equipment and crafting |
| H / M | quick-heal (Healing Potion) / quick mana (Mana Potion) |
| Esc | settings (PvP toggle, zoom, testing tools: test cabin, test materials, skip day/night, teleport to the Underworld) |
| + / - | zoom · R = unstuck (back to spawn) |

## The world
Depth layout (rows): surface ~52–86 · dirt · stone with caves and ores · an **ash/obsidian band** around 224–252
· the **Underworld** (an open cavern, roughly rows 240–290) with an ash floor, floating ash islands and lava lakes.

**Ores and depths** (depth = tiles below the local surface)
| Ore | Where | Pickaxe needed |
| --- | --- | --- |
| Copper | 3–90 (also in dirt) | any |
| Iron | 8–170 | any |
| Silver | 40–190 | Iron or better |
| Gold | 70–175 | Iron or better |
| Mythril | 115–175 (rare) | Gold or better |
| Obsidian | ash band, around lava | Gold or better |
| Hellstone | Underworld only: in the ash near lava and in the floor/ceiling (glows) | Gold or better |

**Structures** (all deterministic from the seed, spaced apart across the wider map)
- Surface: **one starter house** next to spawn, 3 ruined **stone watchtowers** (rope up the inside, chest on top),
  3 abandoned **camps** (lean-to, campfire, chest), 2 **wooden shrines**, 5 half-buried **loot caches**.
- Underground: 6 **mineshafts** (timber frames, rope shafts, skeleton spawns), 6 **buried cabins / treasure rooms**,
  4 **moss & crystal caverns** (glowing crystals drop Crystal Shards), 3 **stone vaults** (brick rooms with hanging
  chains, several chests, skeletons), 4 brick **shrines**.
- Underworld: a **hell-brick bridge** over every big lava lake (posts and braziers), 5–6 ruined **hell towers**
  (chain ladder, Shadow Chest on top), 2 **fortresses** (two floors, chains, Shadow Chests; one has a free **Hellforge**).

**Chests** are opened with right-click (or a pickaxe hit). Loot is rolled from the seed plus the chest's position,
so everyone gets the same chest. Whoever opens it first gets the loot. Tables: *surface* (copper, arrows, building
stuff), *underground* (iron/silver/gold, potions, chains, bombs), *deep* (gold, mythril, mana potions, flaming arrows)
and *Shadow Chest* (hellstone bars, obsidian, potions, and a good chance of an Inferno Staff, Hell Bow, Flamarang,
Fiery Greatsword, Obsidian Skull or Lava Charm). Normal chests can also hold an accessory or a weapon.

## Lava (flowing liquid)
- Each tile holds 0–8 units of lava. Lava falls, spreads sideways and evens out, so digging next to a lake makes it pour into your tunnel.
- Touching it: 40 damage every half second (minus defense), knockback upward, and you **catch fire** (5 HP/s for 4 s).
  You sink slowly and can swim up by holding jump. Lava also burns mobs that aren't from the Underworld.
- **Obsidian Skull**: never catch fire, lava damage halved. **Lava Charm**: 7 seconds of full lava immunity, refilling
  when you're out of lava (shown in the status line). **Molten armor** set: never catch fire.
- You can bridge over lava, wall it off with blocks (placing a block pushes the lava out), or let it drain.
- Lava glows: it lights the Underworld along with hellstone, braziers and the fire mobs.
- Multiplayer: the host simulates lava and sends only the tiles that changed (about 5 times a second). A still lake costs nothing.

## Combat and gear
**Weapons**
| Weapon | Type | Notes |
| --- | --- | --- |
| Wooden / Copper / Iron / Silver / Gold Sword | sword | 8 / 11 / 14 / 17 / 19 damage |
| Mythril Broadsword | sword | 28 damage, bigger swing |
| Fiery Greatsword | sword | 40 damage, huge fiery swing |
| Iron Spear / Mythril Halberd | spear | 13 / 27 damage, long thrust (3.4 / 4.1 tiles) |
| Wooden / Silver / Hell Bow | bow | +4 / +9 / +16 arrow damage. The Hell Bow turns every arrow into a fire arrow |
| Wooden Arrow / Flaming Arrow | ammo | 5 / 8 damage. Flaming arrows glow and set PvP targets on fire |
| Spark Wand / Mythril Staff / Inferno Staff | magic | 11 / 25 (pierces 3) / 34 (fire blast) damage · 5 / 9 / 14 mana |
| Wooden Boomerang / Mythril Chakram / Flamarang | boomerang | 10 / 24 / 32 damage, flies out and returns |
| Throwing Knife / Bomb | thrown | Bombs break blocks, but not obsidian, hellstone, mythril or chests |

Mana: 100, refills about 9 per second after a short pause. Mana Potions restore 100 (M).

**Armor sets** (wear all three pieces for the bonus; armor is drawn on your character in its metal's color)
| Set | Defense (helm/chest/legs) | Full-set bonus |
| --- | --- | --- |
| Copper | 1 / 2 / 1 | +1 defense |
| Iron | 2 / 3 / 2 | +2 defense |
| Silver | 2 / 4 / 3 | +2 defense, +10% run speed |
| Gold | 3 / 5 / 3 | +3 defense, +10% damage |
| Mythril | 4 / 7 / 5 | +4 defense, +15% damage, +8% run speed |
| Molten (hellstone) | 6 / 9 / 7 | +5 defense, +20% damage, never catch fire |

**Accessories (5 slots, each kind counts once)**
| Accessory | Effect | Get it |
| --- | --- | --- |
| Swift Boots | +35% run speed | anvil: 10 iron bars + 3 mushrooms · chests |
| Spring Boots | jump ~50% higher | anvil: 4 iron bars + 6 wool + 10 gel · chests |
| Cloud Charm | double jump | anvil: 6 gold bars + 8 feathers · chests |
| Regen Band | +1.5 HP/s | anvil: 3 gold bars + 6 mushrooms + 3 meat · chests · skeletons |
| Miner's Charm | swing 20% faster, +1.5 tiles reach, head lamp | anvil: 6 iron bars + 2 lenses + 5 torches · chests |
| Guardian Shield | +4 defense, 70% less knockback | anvil: 10 iron bars + 8 bones · chests · skeletons |
| Obsidian Skull | never catch fire, lava hurts half as much | furnace: 20 obsidian · Shadow Chests · fire imps (rare) |
| Lava Charm | 7 s of lava immunity | hellforge: Obsidian Skull + 8 hellstone bars + 6 magma gel · Shadow Chests · bone serpent (rare) |

## Mobs
- **Day, surface:** bunnies, birds, sheep (meat, feathers, wool). **Night, surface:** slimes (gel), wandering eyes (lens).
- **Caves, mineshafts, vaults:** skeletons (bones, torches, iron bars, rare accessories).
- **Underworld (any time):**
  | Enemy | Behavior | Drops |
  | --- | --- | --- |
  | Fire Imp | hovers near you, shoots slow fireballs that set you on fire, teleports around | Demon Horn, hellstone, potions, Obsidian Skull (rare) |
  | Hellbat | fast, erratic swooping flyer that sets you on fire | Hellbat Wing, hellstone |
  | Lava Slime | big hops, sets you on fire, leaves a puddle of lava when it dies | Magma Gel, gel |
  | Bone Serpent | a 10-segment worm that burrows through blocks. Every segment hurts and can be hit | Serpent Scales, bones, hellstone bars, Lava Charm (rare) |
- Multiplayer: the room's host runs all mob AI (fireballs are synced like mobs), hits are sent to the host, and drops go to whoever lands the killing blow.

## Recipes
| Station | Makes |
| --- | --- |
| by hand | Torch ×4 (×8 with gel), Wood Plank ×2, Workbench, Campfire |
| Workbench | Platforms, Door, Rope, walls, Stone Brick, wooden tools, **Wooden Bow, Wooden Arrow ×10 (wood + stone), Flaming Arrow ×10 (10 arrows + torch), Wooden Boomerang, Spark Wand (10 wood, 2 lenses, 3 crystal shards)**, Healing Potion, **Mana Potion (crystal shard + 2 gel)**, Glowsticks, Furnace, Anvil, **copper tools and armor** |
| Furnace | Copper Bar (3 ore), Iron Bar (3), Silver Bar (4), Gold Bar (4), Mythril Bar (5), Hell Brick ×2 (2 ash + obsidian), Obsidian/Hell Brick walls, Obsidian Skull |
| Anvil | Iron, silver, gold and mythril tools, weapons and armor · **Chain ×10 (1 iron bar)** · Iron Spear · Silver Bow · Gold Hammer · Mythril Broadsword/Halberd/Chakram/Staff (mythril + 8 crystal shards) · **Hellforge (furnace + 15 obsidian + 10 hellstone)** · lantern, bombs, knives, accessories |
| Hellforge | Hellstone Bar (3 hellstone + 1 obsidian) · Molten Pickaxe · Molten armor · Fiery Greatsword (+3 serpent scales) · Hell Bow (+4 hellbat wings) · Flamarang (+2 demon horns) · Lava Charm · Brazier |

Exact amounts are in `crafting.js` and in the in-game crafting panel ("only show what I can craft" helps).

## Replacing generated sprites with your own PNGs
Your textures in `assets/` are used as they are. Every other sprite is drawn in code (`sprites.js`).
To replace one, add a PNG with the exact name below to `assets/` and push. It's picked up automatically.
Items are 16×16. Tools and weapons point like `wood picaxe.png`: handle bottom-left, head/tip top-right.
Mobs face right.

| Sprite | File in `assets/` |
| --- | --- |
| Pickaxes | `CopperPicaxe.png`, `GoldPicaxe.png`, `SilverPicaxe.png`, `MythrilPicaxe.png`, `MoltenPicaxe.png` (iron = your `Picaxe.png`) |
| Swords | `wood sword.png` (or `WoodSword.png`), `CopperSword.png`, `IronSword.png`, `SilverSword.png`, `GoldSword.png`, `MythrilBroadsword.png`, `FieryGreatsword.png` |
| Spears | `IronSpear.png`, `MythrilHalberd.png` |
| Bows and arrows | `WoodBow.png`, `SilverBow.png`, `HellBow.png`, `WoodenArrow.png`, `FlamingArrow.png` |
| Staffs | `SparkWand.png`, `MythrilStaff.png`, `InfernoStaff.png` |
| Boomerangs | `WoodBoomerang.png`, `MythrilChakram.png`, `Flamarang.png` |
| Hammers | `WoodHammer.png`, `IronHammer.png`, `GoldHammer.png` |
| Ores (blocks) | `CopperOre.png`, `IronOre.png`, `SilverOre.png`, `GoldOre.png`, `MythrilOre.png`, `Hellstone.png` |
| Hell / cave blocks | `Ash.png`, `Obsidian.png`, `HellBrick.png`, `MossyStone.png`, `Crystal.png`, `Lava.png` (16×16 lava texture) |
| Bars | `CopperBar.png`, `IronBar.png`, `SilverBar.png`, `GoldBar.png`, `MythrilBar.png`, `HellstoneBar.png` |
| Armor (per metal: Copper, Iron, Silver, Gold, Mythril, Molten) | `<Metal>Helmet.png`, `<Metal>Chestplate.png`, `<Metal>Leggings.png`, e.g. `MoltenChestplate.png` |
| Building | `WoodPlank.png`, `StoneBrick.png`, `Platform.png`, `Rope.png`, `Chain.png`, `Torch.png`, `Campfire.png`, `Brazier.png`, `Mushroom.png`, `TimberBeam.png` |
| Stations | `Workbench.png`, `Furnace.png`, `Anvil.png`, `Hellforge.png` |
| Walls (drawn darker automatically) | `DirtWall.png`, `StoneWall.png`, `WoodWall.png`, `PlankWall.png`, `StoneBrickWall.png`, `ObsidianWall.png`, `HellBrickWall.png` |
| Chests | `Chest.png`, `ChestOpen.png`, `ShadowChest.png`, `ShadowChestOpen.png` |
| Potions and misc | `HealingPotion.png`, `ManaPotion.png`, `Lantern.png`, `Glowstick.png`, `Bomb.png`, `ThrowingKnife.png` |
| Accessories | `CloudCharm.png`, `SwiftBoots.png`, `SpringBoots.png`, `RegenBand.png`, `MinersCharm.png`, `GuardianShield.png`, `ObsidianSkull.png`, `LavaCharm.png` |
| Materials | `RawMeat.png`, `Feather.png`, `Wool.png`, `Gel.png`, `Lens.png`, `Bone.png`, `CrystalShard.png`, `DemonHorn.png`, `HellbatWing.png`, `MagmaGel.png`, `SerpentScale.png` |
| Surface/cave mobs | `Bunny.png`, `Bird.png`, `Slime.png` (16×16), `Sheep.png` (24×16), `WanderingEye.png`, `Skeleton.png` (12×28) |
| Underworld mobs | `FireImp.png` (16×16), `Hellbat.png` (16×12), `LavaSlime.png` (16×16), `BoneSerpentHead.png` / `BoneSerpentBody.png` (16×16, head facing right), `Fireball.png` (8×8, flying right) |

The browser console prints this table on every load. The 404 errors you see there for these names are
expected: the game checks for each override and uses the drawn sprite when it isn't there.

## Files (no build step, loaded in this order)
- `index.html`: page, HUD, panels, Photon SDK loader (bump the `?v=` numbers on every update)
- `config.js`: Photon `APP_ID`, `APP_VERSION`, `REGION`, `MAX_PLAYERS`
- `accessories.js`: accessory effects, armor set bonuses, armor colors
- `items.js`: tiles, walls, items, armor sets, tooltips, starting inventory
- `crafting.js`: every recipe, chest loot tables
- `sprites.js`: generated pixel art and the override list · `assets.js`: loads PNGs, overrides and generated sprites
- `structures.js`: every structure builder (house, towers, camps, caches, mineshafts, cabins, caverns, vaults, bridges, hell towers, fortresses)
- `worldGen.js`: seeded terrain, layers, caves, ores, lava lakes, structure placement, chest loot seeds
- `liquids.js`: flowing lava (active-cell simulation, host-authoritative, delta sync)
- `lighting.js`: sunlight, light sources, lava glow and the soft darkness overlay
- `mobs.js`: mob types, AI, spawning/despawning, snapshots, drawing (incl. the bone serpent's segments)
- `network.js`: Photon rooms and events (edits, swings, damage, projectiles, mobs, time, lava)
- `ui.js`: hotbar, inventory, equipment, crafting, settings, room code, HP/mana/status
- `main.js`: player, physics (climbing, lava), items, weapons and projectiles, day/night, chests, rendering, network glue

**Performance:** rendering, lighting, lava and mobs only touch what's near the camera/players (tiles off screen
aren't drawn or lit, still lava isn't simulated, mobs despawn far from everyone). World generation takes ~0.1 s.
Joining players get the seed plus only the edits (blocks, walls, lava), not the whole map.

## Test locally
Serve the folder (browsers block some features on `file://`):

```
python -m http.server 8000
```

Open http://localhost:8000. For multiplayer, open it in two tabs: create a room in one and join from the other.
Settings → *Give test materials* and *Teleport to the Underworld* help you try the late-game content quickly.

## Deploy to GitHub Pages
1. Bump the `?v=` numbers in `index.html` (for example `?v=7` → `?v=8`) so players get the new files.
2. If you changed what goes over the network, bump `APP_VERSION` in `config.js` (now `1.3`).
3. Commit and push to `main`. Pages serves the repo root at https://fancychleb615.github.io/Freeraria-pages/ within a few minutes.
