# Freeraria (test build)

A 2D side-scrolling sandbox prototype. The world is **2400×300** and generated from a seed. It has four overworld
biomes (Forest, Desert, Snow, Jungle), each with its own trees, props, background and mobs.

You can mine, use hammers, build with blocks and background walls, and craft. There is lighting, six ore tiers with
armor sets, and melee, ranged and magic weapons. You can climb chains, wear accessories, and play through a day/night
cycle with a moon that has phases. Surface and underground structures hold loot. At the bottom is a bright
**Underworld** with flowing lava, hell enemies and shadow chests. The HUD has a corner minimap, and **M** opens a
see-through world map with fog of war.

Online rooms hold up to 5 players (Photon Realtime). The game is a plain static site on GitHub Pages with no server
of its own. The in-game chat is shared with everyone in the room; boss warnings and death quips appear in the chat
feed as well.

## Play
- **Customize character** (title screen, or Settings in game): set your name, skin tone, eyes, hair style and
  colour, and shirt, pants and shoe colours. A live preview shows idle/walk/jump/fall. Your look is saved in this
  browser (`localStorage` key `freeraria-character-v1`) and everyone in your room sees it.
- **Solo Offline Test**: starts at once.
- **Create Room**: host a world (optional seed). Click the room code in the top-right corner to copy it.
- **Join Room**: type the host's room code. The host sends the seed and the world size, plus every block, wall and
  lava change so far and the explored part of the map.
- **Invite friends**: open Settings in a room and copy its invite link. Friends enter a name on the invite page to
  join that room.
- **Save and import**: Settings can download gzip-compressed `.frworld` and `.frplayer` files. Import a world to
  continue solo or host it for others; import a player file to restore its hotbar, inventory, armor, accessories
  and character look in the next world or room. Files stay on your device unless you move them yourself.

## Controls
| Key | Action |
| --- | --- |
| A / D | move (on **ice** you slide) |
| W / Space | jump (hold for higher) · double jump with the Cloud Charm |
| S | drop through platforms |
| W / S on a rope or chain | climb (Space jumps off, A/D + Space jumps sideways). You can swing and shoot while hanging |
| 1–0 / mouse wheel | pick hotbar slot |
| Left click | use the held item: swing/thrust, shoot a bow (needs arrows), cast a staff (uses mana), throw a boomerang, place a block or wall, throw, drink/eat, equip |
| Right click | open a chest (loot chests, or your own storage chests) · place a block/wall (uses your last placeable when holding a tool) |
| **F** | **grappling hook** (if you have one anywhere in your inventory): fires toward the mouse, latches onto blocks and reels you in. Space or F lets go |
| E | inventory, equipment, trash slot and crafting |
| **Q** | **throw** the selected hotbar stack (or the stack you're carrying in the inventory) into the world |
| Chat box | Click or tap the top-right chat box, type a message, then press Enter or Send |
| **M** | **world map** (or click the minimap). Drag or arrow keys pan, mouse wheel or + / - zoom, M / Esc close |
| H / N | quick-heal (Healing Potion) / quick mana (Mana Potion) |
| Esc | settings: PvP toggle, zoom, and room invite link. Single-player testing also includes map reveal and testing tools (test cabin, test materials, skip day/night, teleport, and gear) |
| + / - | zoom · R = unstuck (back to spawn) |

When slain, use the on-screen arrows to spectate living players in the room while the respawn timer counts down.

On Android and iOS, touch controls appear in-game: hold the left pad to move and climb, use the right
buttons to jump or toggle inventory, and tap the hotbar to select an item. Touching the world aims and uses
the selected item; a long press keeps using it. Double-tap an interactive block to open or interact with it.
The small gear button beside Inventory opens Settings.
The top-right chat box works with the on-screen keyboard on mobile.
For desktop testing, append `?mobile=1` to the game URL to show the same controls and use them with a mouse.

## The world
The map is 2400 tiles wide and 300 tall. The size is set in `config.js` (`WORLD_CONFIG`, width 1000–4000, height
260–400). The host's size is sent to everyone who joins.

Depth layout in rows, for a height of 300:
- surface around rows 30–95
- each biome's soil and rock, down to about 60 tiles below the surface
- stone with caves and ores
- an **ash/obsidian band** around rows 224–252
- the **Underworld**, an open cavern roughly rows 240–290, with an ash floor, floating islands and lava lakes

**Biomes.** The world is split into wide strips that come from the seed. Spawn is always in the Forest.
- One side of spawn: Forest · **Desert** · Forest · **Snow** · Forest to the edge.
- The other side: Forest · **Jungle** · Forest · a smaller Desert · Forest.
- Underground, biome borders are ragged.
- Terrain blends between biomes: snowy mountains, flat dunes, rough jungle hills.

| Biome | Ground | Underground | Tree | Props | Mobs (day / night) |
| --- | --- | --- | --- | --- | --- |
| Forest / Plains | grass, dirt | stone | **Oak**: 6–12 tall, root flares, side branches with leaf clusters, big layered canopy | tall grass, wildflowers, pebbles, mushrooms, fallen logs | bunnies, birds, sheep / slimes, wandering eyes |
| Desert | sand | sandstone (+ stone) | **Cactus**: segmented, with arms | dry shrubs, pebbles | scorpions, vultures, antlions / mummies, scorpions, vultures |
| Snow / Tundra | snow | ice and snow pockets in stone | **Boreal pine**: 9–16 tall, tiered and snow-laden | frosty shrubs, pebbles | arctic foxes, penguins, ice slimes / ice slimes, wolves |
| Jungle | jungle grass, mud | mud pockets in stone, hanging vines | **Rich Mahogany**: 11–19 tall, wide canopy with vines, leafy branches | ferns, wildflowers, mushrooms | frogs, parrots, jungle slimes, hornets / jungle slimes, hornets |

**Ground props** don't block movement. They break in one hit, are replaced when you build over them, sway in the
wind and bend as you walk through. Vines fall when the block they hang from is mined.

**Cave entrances.** About 14 sloped tunnels lead from the surface down into the cave network, so you can explore
without digging straight down.

**Ores and depths** (depth = tiles below the local surface)
| Ore | Where | Pickaxe needed |
| --- | --- | --- |
| Copper | 3–90 (also in dirt, sand and snow) | any |
| Iron | 8–170 | any |
| Silver | 40–190 | Iron or better |
| Gold | 70–175 | Iron or better |
| Mythril | 115–175 (rare) | Gold or better |
| Obsidian | ash band, around lava | Gold or better |
| Hellstone | Underworld only: in the ash near lava and in the floor/ceiling (glows) | Gold or better |

**Structures.** All come from the seed. The numbers are for a 2400-wide map and scale with the width. They are
kept well apart: at least 70 tiles between surface builds, 45 in the desert, 26 underground and 34 in the Underworld.
- **Surface:**
  - **one starter house** next to spawn
  - about 5 ruined **stone watchtowers**, 5 **camps**, 4 **wooden shrines** and 1–4 **loot caches**
- **Desert:**
  - a sandstone **pyramid** in each big desert. A corridor leads to a dark chamber, and a rope shaft drops into a
    buried treasure room. Its 3 chests use the pyramid loot table.
  - one or two broken **desert ruins** per desert
- **Underground:**
  - about 8 **mineshafts** (timber corridors with rope shafts down to side rooms)
  - about 6 **outposts**: underground cabins in the biome's own wood or sandstone, with furniture, torches, a chest,
    and sometimes a second floor (rope + platforms) with bookshelves and another chest
  - about 3 **Sword Shrines**: tall mossy brick halls with a **sword in the stone** on a dais (see below)
  - about 4 **bunkers**: rows of ruined brick rooms with missing bricks, cobwebs, skeletons, loot, and spike pits
    hidden under **cracked bricks** that give way when you stand on them
  - about 3 **ruined bridges**: a broken brick bridge over a chasm (gaps, cracked bricks, collapsed pillars, spikes
    at the bottom and a rope to climb back up), with a chest on the bridge
  - about 7 **grottos**, themed by the biome above and depth: **mushroom** (glowing blue grass, giant glowing
    mushrooms), **crystal**, **sandstone** (desert), **ice** (glowing icicles, snow), **jungle** (vines, ferns) and
    **ember** (obsidian, hellstone and a small lava pool, just above the Underworld)
  - about 2 **spider nests** (thick cobwebs, a web-wrapped chest), 2 **flooded ruins** (a brick hall half full of
    water; swim down to the chests, mind your breath) and 2 **abandoned libraries** (bookshelves, a reading desk, a gallery and a chest of magic loot)
  - Every underground build carves 3-tile-tall entrance tunnels with solid floor on both sides, and everything
    is placed from the world seed, so all players get the same layout. Changes during play (opened chests,
    broken bricks, the pulled sword) travel through the normal tile sync.

### Traps
- **Spikes:** 14 damage and a knock-up when you touch them (craft 4 at an anvil from 1 Iron Bar + 4 Stone).
- **Cobwebs:** you move at a crawl inside them; any tool clears one in a single hit.
- **Cracked bricks:** give way about half a second after you stand on them.

### Sword Shrines and the Bone Colossus (mini boss)
Right-click the sword in the stone to pull it out. You get the **Ancient Blade**, a unique sword
found nowhere else: a standard-sized glowing teal blade, 26 damage at 0.27 s, and every swing also fires a short
**spectral beam** (half damage, pierces 2 enemies). It glows while held. A solid early/mid-game sword: above the
ore swords, below the Eye King and Underworld gear. Then the
ground shakes, rubble flies, and over about 3 seconds the **Bone Colossus** wakes: a giant skeleton rising out of the floor
(skull with a moving jaw and glowing eyes, spine, ribcage and long two-bone arms; its legs stay buried). About
**2500 HP** over three phases; the health bar at the bottom shows the phase:
1. **Smash its hands** (500 HP each; the skull is immune). The skull directs them:
   - **Slam:** a hand rises over you and crashes down (stuck in the floor for a moment afterwards: hit it!).
   - **Sweep:** a hand pulls back beside you and swipes across.
   - **Crush:** both hands line up on either side of you and clap together. Jump!
   - **Double slam:** both fists slam at once and send **shockwaves** rolling along the floor. Jump over them.
   - The skull spits fans of bone shards. With one hand left, that hand gets faster and its slams make shockwaves.
2. **The skull is exposed** (1500 HP): it drops lower, calls down **bone rain** (red warning marks on the floor, then
   bones fall from the ceiling) and **dives** onto you, staying stuck on the floor for a moment afterwards.
3. **Enraged** (under half): the ribcage bursts open around a glowing core and fires bone shards in every direction,
   with more bone rain and faster attacks.

**Arena:** when it wakes it measures its room (walls at mid height so the doorways don't count, ceiling and floor)
and every part of it is clamped inside that box in every phase, so it can't drift, dive or slam out of the shrine.
**Death:** at 0 HP it doesn't just vanish: a white flash and a split-second hit-stop, then the screen shakes while
bones rain off it, its jaw drops, its eyes go dark and it sinks into the floor, and finally the skull shatters into
a burst of bone (about 3.6 s, seen by everyone). The boss bar has a gold-trimmed frame with a nameplate, a
trailing damage fill that catches up a moment after each hit, 10% ticks, gold phase markers and an HP readout.
When it dies every player in the fight gets **14-18 Ancient Bones** and a **Cursed Eye Artifact**. Online, the host decides who pulls the sword (so only one player can get it) and runs the
boss like any other mob; the phase comes from what's left of it, so it needs no extra network data.
**Testing:** Settings → *Gear up* (Molten armor, Doombringer, Ancient Blade, Hell Bow, potions, grappling hook) and
*Go to the boss room* (teleports you next to the nearest Sword Shrine and puts a fresh sword back in the stone).

## Dropped items, trash and storage chests
- **Dropping items:**
  - Press **Q** to throw the selected hotbar stack.
  - Or, with the inventory open, pick a stack up and click anywhere in the game area.
  - Dropped items fall, land on blocks, and fly to whoever walks within ~3.5 tiles and has room for them.
  - **Cooldowns:** your own throw can't be picked up again for 1.5 s; anyone else can grab it after 0.6 s.
  - **Full inventory:** chest loot, mob drops and crafting overflow land at your feet instead of being lost.
  - **Clean-up:** items are removed after 10 minutes on the ground.
- **Dropping online:**
  - Everyone sees dropped items, and players who join get them with the world.
  - Picking up goes through the room's host, so two players can never both get the same stack.
- **Trash slot** (next to your equipment):
  - Drop a stack on it, or **Shift-click** a stack, to throw the **whole stack** away in one click.
  - Putting something new in deletes what was there before for good (a message tells you).
  - Clicking the trash with an empty hand takes the last trashed item back, in case you made a mistake.
- **Wooden Chest:** craft it at a workbench from 8 any Wood + 2 Iron Bars and place it like a block.
  - **Using it:** right-click to open its 20 slots above your inventory. **Shift-click** moves stacks between the
    chest and your inventory, **Loot all** takes everything, and **Deposit all** stores everything except your hotbar.
  - **Closing:** walking more than 7 tiles away, or closing the inventory, closes it.
  - **Online:** every slot change is sent to the room, and joiners get every chest's contents with the world.
    Only one player can have a chest open at a time, so items can't be duplicated.
  - **Breaking:** a chest with items in it can't be broken (and neither can the block under it), and bombs don't
    hurt it. Empty it first.

## Doors
- Doors are **1×2 tiles**, about the same height as your character. Place one on its bottom tile; it needs 2 free
  tiles, ground under it, and nobody in the way.
- **They open by themselves** when you walk up to them, swinging away from you, and **close again** half a second
  after nobody is near.
  - Closed doors block movement, mobs included.
  - A door never closes while a player or mob is in the doorway, so it can't trap anyone.
- Breaking either part removes the whole door and gives back one Wooden Door.
- Opening and closing travel as ordinary block edits, so everyone in the room, including people who join later,
  sees the same door state. Each player's own game opens the doors they walk into; the player nearest to an open
  door closes it.

## Special chest loot
Every chest still rolls its loot from the world seed plus its position, so everyone sees the same contents. Each
chest can add one rare extra for its type, plus one roll on its biome's special loot.

| Item | What it does | Where |
| --- | --- | --- |
| **Greatblade** (giant sword) | long, slender blade: 27 damage, slow (0.5 s) sweeping slash with ~5.2 tiles of reach that also hits a bit behind you, 2× knockback | surface/underground chests, Forest & Desert chests |
| **Titan Claymore** (giant sword) | 44 damage, 0.55 s, ~5.7 tiles of reach, 2.4× knockback | deep chests, pyramids |
| **Doombringer** (giant sword) | 64 damage, 0.6 s, ~6.2 tiles of reach, 2.8× knockback, fiery (glows) | Underworld Shadow Chests |
| **Grappling Hook** | F fires it (range ~21 tiles). It checks every tile it passes, latches onto solid blocks, and reels you in with gravity off until you jump off (Space) or press F again. A miss comes back. Other players see the chain | most chests, especially Forest and Jungle, or **craft it at an anvil: 3 Iron Bars + 20 Chain** |
| **Spelunker Charm** (accessory) | ores, crystals and chests within ~30 tiles glow and sparkle through the dark | underground and deep chests, Snow and Jungle chests |
| **Cloud Charm** (accessory) | mid-air double jump | Desert and Forest chests (and the anvil recipe) |

Biome specials: Snow chests can hold the Ice Blade and Jungle chests the Jungle Spear.

## Character animation
The animation state machine runs on delta time and your speed:
- **idle:** a slow breathing bob and gentle arm sway.
- **walk:** an 8-frame pixel cycle (contact, down, passing, up for each foot) with arms swinging opposite to the legs
  and a 1-pixel bounce. It plays faster the faster you move. Limbs are crisp pixel blocks; only a swung weapon arm rotates.
- **jump** (rising) and **fall:** distinct poses.
- **climb:** for ropes and chains.
- **hooked:** arms up while hanging from the grappling hook.
- **Swings:** weapon and tool swings are drawn on top of any pose, so you can swing while walking, jumping or
  falling. Giant swords use a separate tall sprite (long thin blade, vine guard, gem hilt) scaled so the tip
  reaches exactly as far as they hit, with a thin crescent slash that follows the tip.

### Firelight

Fire weapons and tools (Fiery Greatsword, Doombringer, Hell Bow, Flamarang, Molten Pickaxe) glow while you hold
them, and each Molten armor piece adds light (the more pieces, the brighter; held + armor stack). You get a light
radius in the lighting pass plus a warm orange halo that only shows at night or underground, and a few embers.
Online, the light and whether it is firelight travel in `STATE`, so other players see your glow too.

Characters are drawn in layers so colours and armor never clip: back hair → back arm → legs, leg armor and shoes →
torso and chest armor → head and face → front hair or helmet → held item → front arm. Online, your animation state
and facing are sent with your position, so other players animate the same way.

## Sky, backgrounds and the Underworld
The background is drawn back to front, so the sky never shows through mountains, hills or tiles:
1. A **sky gradient**: blue by day, orange and purple at sunset, deep navy at night, tinted per biome (warmer
   over the desert, crisp over the snow, misty over the jungle).
2. **Twinkling pixel stars**, a **pixel moon** whose phase changes every night, and the sun. Then drifting
   clouds, plus an **aurora** over the snow biome at night.
3. **Parallax layers** for each biome. They are tinted for dusk and night and cross-fade as you walk from one biome
   into the next.
   - **Forest:** distant blue mountains, then your `Background-plains.png`. Its painted sky is made transparent
     when the game loads so the live sky shows behind its hills.
   - **Desert:** mesas, dunes, and closer dunes with cacti.
   - **Snow:** jagged peaks, pine hills, snowdrifts.
   - **Jungle:** misty canopy with waterfalls, layered canopy, big leaves.
4. **The Underworld backdrop** fades in as you go down: a fiery horizon, basalt pillars with flowing lavafalls,
   stalactites and rising embers.

**The Underworld is bright and readable.** It has a warm ember glow everywhere, and lava, hellstone and braziers
shine extra bright down there. Shadows are tinted crimson instead of pitch black.

## Maps
- **Minimap** (top right, above the room code):
  - follows you, showing terrain, lava and structures you've found
  - shows a star at spawn and a coloured dot for every player
  - labels the biome or depth you're in, with your coordinates
- **World map (M):** a large, see-through overlay showing biomes, caves, lava, structures (with names when zoomed
  in), spawn, and every player's position and name. It has a legend and shows the tile under the mouse.
- **Fog is fully opaque** on the minimap and the world map (crisp cells, no blur, no see-through map), so nothing
  you haven't explored leaks through.
- **Ancient Compass** (workbench: 20 stone, 3 copper bars, 5 torches): use it to pin the nearest Sword Shrine that
  isn't on the map yet. Only the ⚔ pin appears (the caves around it stay hidden); on the minimap it sits on the
  edge pointing the way when it's off-screen. Pins are shared with the whole room (MAP_MARK), sent to players who
  join, saved with your map and in world save files.
- **Fog of war:** you only explore what you can actually **see**: lit tiles that open space connects to you, out to
  about 30 tiles (plus a small circle right around every player in the room, so teammates still explore for each
  other). A torch-lit room behind solid rock stays hidden until you reach it. Underground, places you haven't
  explored are also **pitch black in the world view**, not just on the map. Your
  explored map is saved in the browser for each world, and the host sends theirs to people who join. Settings →
  *reveal the whole map* turns fog off for you.
- The map is a 1-pixel-per-tile picture kept in memory. It's updated tile by tile when blocks or lava change, so
  opening it never lags.

### The Eye King (2nd boss)
Use a **Cursed Eye Artifact** (dropped by the Bone Colossus) **at night** to summon the Eye King above you; by day
the artifact stays shut and isn't used up. A huge veined eyeball that flies straight through blocks, always turning
its pupil toward its target. 3200 HP solo, 30 contact damage, a bit faster than the Colossus.
1. **Phase 1:** circles above and around you, bursts out **swarms of mini eyes**, and **dashes** at you: before
   every dash it glows red and shows a dashed aim line, then charges in a straight line (with a motion trail).
2. **Phase 2 (under half):** spins and flashes while it transforms (can't be hurt for that moment), tears open into a
   fanged maw and spits out a ring of mini eyes. Then: chains of three faster dashes, **eye-beam sweeps** (the pupil
   charges up with a growing glow first, then sweeps a stream of bolts across ~80 degrees), aimed bolt fans and
   more mini eyes (at most 12 alive at once).
- **Dawn, or nobody left:** it flies off into the sky and despawns (its mini eyes vanish too).
- **Death:** flash + hit-stop, it shakes and spins while cracks spread and blood sprays, then bursts. Every player in
  the fight gets **20-24 Cursed Eye Fragments** (one kill is always enough for the Eyeforged Pickaxe) and an
  **Eye Staff** (fires mini-eyes that home in on enemies).
- Online, the host spawns it (EYE_SUMMON) and runs it like any mob; its attack state travels with the mob sync so
  everyone sees the telegraphs.

### Shopkeepers, houses and coins
- **Coins:** enemies drop a few for whoever kills them (more for tougher ones), and bosses drop a pile for every
  fighter (Colossus 80-120, Eye King 150-200, Abyssal Wall 300-400). Shopkeepers also buy your items.
- **Valid house** (right-click a workbench, bookshelf, anvil or furnace to check): enclosed by blocks/doors with
  30-360 tiles of space inside, a background wall behind every tile (built walls like planks/bricks, or any wall
  you placed), a **door**, a **light** (torch, lantern, campfire...), **furniture** (workbench, bookshelf, anvil,
  furnace or wooden chest) and floor to stand on. The starter house already counts.
- **Three shopkeepers** move into vacant valid houses, but only **while nobody is near the house** (they arrive
  off-screen, never in front of you), not in a world's first minute, and at least a minute apart:
  1. **Pip the Supply Merchant:** torches, rope, platforms, arrows, bombs, glowsticks, potions, a bucket, lanterns.
  2. **Wren the Explorer:** grappling hook, Ancient Compass, chain, mobility and utility accessories (the Abyssal
     Compass once the Eye King is beaten).
  3. **Bruna the Armorer** (moves in after the Bone Colossus is beaten): ore bars, knives, flaming arrows,
     shield and regen charms.
- They wander inside their house by day, stay home at night, stop and face you when you come close, and can't be
  hurt. Break a house (e.g. remove its door) and its shopkeeper leaves until there's a valid one again.
- **Trading:** press **E** next to a shopkeeper (or right-click them). Click an item to buy it; **shift-click** your
  own items (or drop one on the $ slot) to sell. They won't buy blocks, ammo, summons or ritual items. Purchases
  are your own (unlimited stock), so nothing can be duplicated between players.
- Online: shopkeepers are run by the host like any mob (everyone sees them, joiners included); "boss beaten"
  flags travel as BOSS_FLAG and with the world (bd), and are kept in world saves.

### The Hell Sanctum and the Abyssal Wall (final boss)
- **The Sanctum (v1.21 layout):** one per world, generated from the seed on the Underworld floor. Above ground is a
  compact **ritual room** (entered from the side through a short tunnel): a **3-pedestal altar** next to a sealed
  vertical shaft (glowing Abyss Seal runes). Directly underneath is the **boss arena**: a hellbrick corridor 130
  tiles long and 20 tall, with three levels of one-way bridges (stand on them, hold Down to drop, jump up through),
  obsidian pillars, **crumbling pillars**, small **lava troughs** and **spike strips**. Seal, altar and pedestals
  can't be mined or bombed; lava around it is filled in so it never floods. Normal Underworld mobs never spawn in the
  arena or the ritual room.
- **The drop:** filling the altar opens the shaft. Jump down into the arena: the landing never hurts, and the
  Abyssal Wall rises from the pit at the near end as soon as someone is in the arena.
- **Abyssal Compass** (hellforge: 6 hellstone bars, 10 obsidian, 3 magma gel) pins the Sanctum (☠) on the map.
- **The ritual artifacts** (each a drop and craftable at the hellforge, so a world can't get stuck):
  1. **Relic of Bones**: the Bone Colossus drops one per fighter, or 20 Ancient Bones + 8 hellstone bars.
  2. **Cursed Void Iris**: the Eye King drops one per fighter, or 20 Cursed Eye Fragments + 8 hellstone bars.
  3. **Molten Abyss Core**: in about 1 in 20 Underworld chests, or an expensive recipe (40 hellstone bars,
     30 obsidian, 20 magma gel, 6 demon horns, 6 serpent scales).
- **The altar:** right-click a pedestal with its artifact to place it (the host confirms, so it's only used up once
  it's accepted; everyone sees the glowing artifact). When all three are in, the room shakes and flashes, the seal
  bursts open and the shaft down to the arena opens. **The Abyssal Wall** rises out of the pit once a player drops in
  (the pit and shaft close again once it's out).
- **The Abyssal Wall:** a towering wall of flesh across the whole corridor that advances toward the far end.
  - Its body can't be hurt: hit its **two Infernal Eyes** (2400 HP each) and its **Abyssal Maw** (3600; takes
    +50% damage while open). All three gone = it dies. +35% HP per extra player.
  - Eyes: aimed hellfire volleys, and telegraphed (glowing) sweeping flame beams. Maw: opens to spit Abyss Leeches.
  - Pacing: it speeds up if the party gets far ahead and eases off when you're close. It dissolves blocks that
    players placed in its path so nobody gets snagged (the arena itself is left alone).
  - Touching its teeth: 50 damage, you catch fire and get **launched forward** away from it (no instant death).
  - Reaching the far end: it slams into it (a big hit for anyone caught there) and retreats to the middle.
  - **Enraged under 30%:** faster attacks, longer tendrils, and a telegraphed **suction** (the maw inhales first):
    you drift toward the wall unless you hang on with a grappling hook.
  - Death: it convulses, gore bursts down its whole height, then it collapses. Every fighter gets an
    **Abyssal Repeater** (22 damage, very fast, flaming arrows).
  - Afterwards (or if the party wipes / leaves for a few seconds) the seal reforms and the pedestals empty, so it
    can be fought again.
- Online: the host confirms artifacts (ALTAR_PLACE / ALTAR_OK), plays the ritual (RITUAL), opens and closes the seal
  as tile edits and runs the boss like any mob.
- Music: `./audio/hellboss.mp3` plays during the fight once you add it (until then the boss theme). Sound slots:
  `ritual.mp3`, `wall_roar.mp3` (the inhale). Test button: Settings -> *Go to the Hell Sanctum*.

### Public-readiness (v1.21)
- **Chat filter:** every message is checked by the sender, then sent to the room's host, which checks it again
  (word filter + rate limit) and relays it; every player filters what they receive once more and only accepts chat
  relayed by the host. Leetspeak, accents, repeated letters and spaced / dotted spellings are normalized first.
  Words live in `./chat-blocklist.json`: `"mask"` words become `***`, `"block"` words stop the message. The file
  ships empty, so fill it in. Limits: 140 characters, 4 messages per 6 s, 0.7 s apart, no repeats within 8 s.
  Player names that hit the filter are masked, or shown as "Player". (Photon has no custom server code, so the host
  is the "server" here.)
- **Underworld balance:** pre-boss Hell mobs hit softer and have less HP (Fire Imp 55 HP / 14, Hellbat 32 / 15,
  Lava Slime 48 / 14, Bone Serpent 300 / 20, fireballs 13) and spawn less densely. Lava from lava slimes is
  temporary and cools after 10 s for everyone.
- **Fall damage:** falls of more than 16 tiles hurt (6 HP per extra tile, +5). Spring Boots add 8 safe tiles and
  the Cloud Charm adds 3. Landing in water, grappling, climbing, a double jump or getting webbed resets the
  fall. The drop into the boss arena is always safe.
- **Test tools are Solo Offline Test only:** the test buttons, the R spawn-teleport key and the
  `window.Freeraria` debug API (reads as undefined) are disabled in online rooms. Only the host may change the time of day
  (TIME packets from anyone else are ignored).

### Caves update (v1.22)
New worlds are generated with **world gen 2** (`world.gen`). Worlds saved before v1.22 are gen 1 and keep their
old terrain exactly, so the new caves only appear in newly created worlds.
- **Minecart lines:** long rail lines underground (tunnels, wooden trestles over gaps, torches, a "mine" chest at
  the start). Right-click a rail to ride: A / D speed up, Space jumps, S gets out, right-click again also gets out.
  Slopes speed you up, a fast cart rams monsters, and flying off the end of a line can hop you out.
  Craft *Minecart Track* x20 at an anvil to lay your own.
- **Gems and geodes:** amethyst, sapphire, emerald, ruby and diamond ore (deeper = rarer, need a better pickaxe).
  Geodes (in the rock and from nests) crack open with a left-click for 2-3 gems, sometimes shards or coins.
  Anvil: **gem staffs** (8 gems + a bar, 13-27 damage bolts) and **gem hooks** (10 gems + 20 chain + a bar,
  range 380-520, coloured chain).
- **Mushroom caves:** glowing giant mushrooms, gas vents (a cloud puffs 3 s of every 9 and hurts 7 per 0.6 s),
  Sporelings and Fungal Floaters, Spore Sacs -> Spore Bombs (poison cloud) and Mushroom Stew.
- **Crystal caverns:** crystal walls, packed gem ore, big geodes, Crystal Slimes and Shardlings (turrets that lob
  crystal shards). Crystal Blocks and Crystal Walls to build with.
- **Cave events (host):** cave-ins in tunnels (dust warnings, then falling rocks, 20 damage), Monster Nests
  (keep spawning the local monsters while you're near; break one for coins, geodes, a gem and maybe a potion),
  and **Dusty the Wandering Prospector**, who sometimes sets up camp near someone deep underground and sells
  mining gear (E / right-click to trade) before moving on.
- Zone mobs replace skeletons inside the mushroom and crystal caves. Each zone also has its own themed chest.

### Windows that join up, faster rain (v1.27)
- **Connected glass:** Glass blocks, Wooden Windows and the glass walls join with the same piece next to them: one big
  pane with a frame only around the outside (no grid lines). Wooden Windows and Framed Glass Walls keep thin wooden
  bars between panes. Glass and Sea Glass walls round off outside corners and turn stepped edges into straight 45° slopes
  (the wall around shows in the cut corners), so you can shape windows from squares: crosses,
  diamonds, octagons, arches. (chunks.js picks `tex_mask_phase`: mask 1 up, 2 right, 4 down, 8 left; phase = x&1 | (y&1)<<1.)
- New: **Sea Glass Wall** (teal stained glass: glass 2 + copper bar 1 → 8), **Framed Glass Wall** (glass 1 + plank 1 → 4),
  **Red / Green Curtains** (wool 3 + mushroom / vine → 2; walk-through cloth, the top piece gets a curtain rod).
- **Rain on slow PCs:** drops live in fixed arrays, the row where rain stops is cached per column, all streaks are one
  draw call, and the amount of rain drops automatically when the frame rate falls. Rain now lands on tree leaves too.

### Weather (v1.26)
`weather.js`: the host rolls the weather every few minutes (clear, rain or a thunderstorm) and sends it in its STATE
(`wx`), like the clock. Everyone draws it locally:
- **Rain** slants in the wind, stops at roofs, platforms, trees and sky islands (so you stay dry indoors and
  underground) and splashes where it lands. In the snow biome it falls as **snow** instead.
- **Storms**: heavier rain, a darker sky and **lightning** bolts with a flash (sound slot `audio/sfx/thunder.mp3`).
  Storms often ease into rain before clearing.
- The sky turns grey and daylight dims a little while it's wet.
- **Music:** `audio/rain.mp3` plays while it rains near the surface (it wins over the ocean theme; bosses and the
  Underworld still win over it).
- Solo test tools (Settings): Clear sky / Rain / Storm buttons.

### Builder's update, oceans and new music (v1.25)
New worlds are **world gen 4** = gen 3 + oceans (`oceanGen.js`). Older saves keep their terrain.
- **Oceans** at both ends of the world (about 110 tiles each in a 2400-wide world): the land slopes down into a sandy
  beach, then the sea gets deeper toward the edge (about 35 tiles at the very end). Buildings are kept out of the
  ocean strips; caves under the sea floor are sealed so the sea doesn't drain into them.
- **Building blocks:** Glass (furnace: 2 sand) and Wooden Windows (workbench: 2 glass + 1 plank = 2) are solid but
  see-through, Red Brick (furnace: 2 dirt + 1 stone = 2), Roof Shingles (workbench: 2 planks + 2 stone = 4), Polished
  Stone (furnace: 2 stone), Wooden Fence (workbench: 2 planks = 4, you walk through it) and the Hanging Lantern
  (anvil: 1 iron bar + 1 torch, hangs under a block or platform, bright light).
- **Walls:** Glass Wall (1 glass = 4) is see-through and lets sunlight in; Red Brick Wall and Polished Stone Wall.
- **Music:** `audio/ocean.mp3` on the beaches and seas, `audio/hell.mp3` while exploring the Underworld and
  `audio/hellfight.mp3` for 12 s after a fight there (and for the Abyssal Wall).

### Laptop controls (v1.24.1)
`laptop.js` guesses when you're on a laptop (touchpad-style scrolling, or a battery that isn't full and plugged in)
and offers touchpad-friendly controls once per browser. Turn them on or off any time in Settings (Esc). Phones and
tablets keep the touch controls and never see the offer.
- **Hold Shift** = use your item (like holding the left button), so you never have to click-and-drag on a touchpad.
- **Hold C** = right-click actions: place blocks, open chests, talk to shopkeepers, ride minecarts.
- **Smart cursor:** a pickaxe or hammer works on the first block (or wall) between you and the cursor, outlined in
  yellow, so you don't need pixel-perfect aim. Chests, doors and plants are only hit when you point right at them.
- **Calmer scrolling:** a two-finger swipe moves the hotbar a slot or two instead of racing through it (a mouse wheel
  still moves one slot per notch, with or without laptop controls). **Pinch** zooms the game instead of the page.

### The Puppeteer (v1.24)
A post-game boss for after the **Abyssal Wall**. Craft a **Cursed Marionette** at the hellforge (8 hellstone bars,
6 cursed eye fragments, 6 ancient bones, 10 wool) and use it anywhere: it only answers once the Abyssal Wall has
fallen in your world.
- **Strings:** four glowing knots hang below it, tied to its control bar. While any are left it takes only 40%
  damage. Cut all four and it is **stunned** for a few seconds (double damage), then new strings unspool.
- **Shadow copies:** it strings up a dark copy of every player in the fight, with their look, armor and the weapon
  they are holding: melee copies dash at you, ranged copies shoot arrows, magic copies cast bolts and summoner
  copies call shadow wisps. Each copy hunts the player it copies. They go limp while the boss is stunned.
- **Attacks:** needle fans, a shaking wind-up then a dive (plus a needle burst in phase 2), and thread rain:
  threads appear above you and drop needles. Below half HP it is enraged and remakes copies faster.
- **Drops (summoner gear):** Marionette Staff (a marionette minion that dashes through enemies), Puppeteer's Spool
  (accessory: +2 minion slots, +15% minion damage), 20-26 Soul Thread and coins. Soul Thread + hellstone make the
  **Threadbound** set (+5 defense, +3 minion slots, +35% minion damage).
- Has its own music slot `./audio/puppeteer.mp3` (falls back to the boss theme until that file exists).

### Sky update (v1.23)
New worlds are **world gen 3** = gen 2 + sky islands (added last with their own random stream, so nothing else
moves). Gen 1 and gen 2 saves keep their terrain, so islands only appear in newly created worlds.
- **Sky islands:** ~6 floating islands (in a 2400-wide world) of grass, dirt and soft clouds high above the surface,
  with Starstone ore and a **sunplate shrine** holding a sky chest (starstone bars, feathers, clouds, sunplate and a
  rare: Starfall Staff, Sky Hawk Staff, Arcane Band, Summoner Emblem or a Flying Carpet). Clouds let light through
  and landing on one never hurts; the ground under an island stays sunlit. **Harpies** circle up there, throw
  feathers and drop Feathers (sometimes Starstone Ore).
- **Flying Carpet** (accessory, anvil: 20 wool + 10 feathers + 5 gold bars, or sky chests): hold Space in mid-air
  once your jump is spent to rise on a magic carpet for 6 s (about 60 tiles), then keep holding Space to glide down
  safely. Refills when you land.
- **Mage:** Starfall Staff (stars drop from the sky onto the cursor, through blocks), Storm Tome (fast piercing
  lightning), Arcane Band (+40 max mana, faster refill) and the **Starweave** set (+20% magic damage, 20% less mana
  cost, +60 max mana). Starstone ore -> Starstone Bars at a furnace.
- **Summoner:** minion staves call a minion that follows you and fights on its own: Slime Staff (gel + iron),
  Sky Hawk Staff (starstone + feathers), Bone Skull Staff (ancient bone + gold, shoots), Imp Staff (hellstone +
  demon horns at the hellforge, shoots fire). You get **1 minion slot**; the **Plumeweave** set adds 2 slots and
  +20% minion damage, the Summoner Emblem adds 1 slot and +10%. Summoning past your limit replaces the oldest
  minion. Mix freely: any armor works with any weapon.
- Network: STATE carries `cp` (on a carpet) and `mn` (your minions as [type, dx, dy, facing]); minions are simulated
  by their owner like projectiles and hit mobs through the normal MOB_HIT path.

### Progression (v1.16)
Ore sets -> **Bone Colossus** (Bonewarden gear) -> **Eye King** (Eyeforged gear + pickaxe) -> **Underworld** (Molten).
- **Pickaxe tiers** decide what you can mine: tier 1 (wood, cactus) copper · 2 (copper) iron · 3 (iron, silver)
  silver and gold · 4 (gold) mythril · 5 (mythril) obsidian · **6 (Eyeforged) Lava Rock and hellstone** ·
  7 (molten) everything. A weaker pickaxe tells you which tier you need.
- Bars take more ore (copper/iron 4, silver/gold 5, mythril 6), ore gear costs ~30-40% more bars, and ore veins
  are a bit rarer, so gearing up takes a while.
- **Boss gear** (anvil): Bonewarden armor (Ancient Bones + mythril bars, set +4 def +15% dmg) and Bonewarden Bow;
  Eyeforged Pickaxe (15 fragments + 6 mythril bars), Eyeforged Blade and armor (set +5 def +18% dmg +10% speed).
  Armor defense: mythril 15 -> Bonewarden 17 -> Eyeforged 19 -> Molten 24.
- **Refight the bosses:** craft an **Ancient Skull** (20 bone, 30 stone, 4 gold bars) and use it **inside a Sword Shrine**
  whose sword has already been pulled: the Bone Colossus rises from that shrine's pedestal again (anywhere else the
  skull does nothing and isn't used up),
  or a **Cursed Eye Artifact** (8 lenses, 6 silver bars, 3 crystal shards; night only). Only one of each boss can
  be alive at a time, and a blocked summon isn't used up.

### The Lava Rock barrier
A sealed crust of **Lava Rock** (5-8 tiles thick, from the world seed, laid down after caves and structures so
nothing tunnels through) separates the deep caves from the ash band and the Underworld. Only a **tier 6
(Eyeforged) pickaxe** can break it: weaker ones just clink off with sparks and a hint, and bombs can't crack it.
Broken Lava Rock is shared like any other block, so everyone sees the tunnel into the Underworld.

### Combat feedback
- **Damage numbers** float up and fade: yellow for your hits, orange with "!" for **critical hits** (8% chance,
  1.5x damage), bigger pale ones for heavy hits (30+), grey for your teammates' hits, red when a player gets hurt.
- **Hit flash:** enemies and bosses flash white, then red, when hit (falls back to a flicker on older browsers).
- **Screen shake:** small on crits and heavy hits, stronger for bombs, inferno blasts, Colossus fist slams and the
  Eye King's dashes, and for big hits you take.
- **Teammate waypoints:** teammates who are off-screen get an arrow at the screen edge in their colour, with their
  name and distance in tiles (kept clear of the HUD).

### Boss HP scaling
Both bosses get **+35% HP for every extra player** within about 60 tiles when they appear (2 players = 1.35×,
5 players = 2.4×).

## Music
- A looping **Day theme** and **Night theme** (`./audio/day.mp3`, `./audio/night.mp3`; paths at the top of
  `audio.js`) crossfade over 4 seconds as day turns to night and back.
- **Boss theme** (`./audio/boss.mp3`): starts from the top the moment the sword is pulled and plays while you're near
  the Bone Colossus (its rise, the fight and its death animation), then fades back to day or night once it's gone.
- **Eye King theme** (`./audio/eyeboss.mp3`): not made yet; until the file is there the Bone Colossus theme plays
  in that fight. Drop the file in and it's used automatically.
- **Sound effect slots** (`SFX` at the top of `audio.js`, silent until you add the files): `./audio/sfx/eye_summon.mp3`,
  `eye_dash.mp3` (dash telegraph), `eye_beam.mp3` (beam charge), `eye_roar.mp3` (transform), `eye_death.mp3`,
  `boss_death.mp3` (Colossus), `clink.mp3` (pickaxe bouncing off Lava Rock). Each is only requested the first time it's needed.
- **Sword Shrines are silent:** walk into a shrine whose sword is still in the stone and the music fades out.
- **Seamless loops:** tracks are decoded once with the Web Audio API and looped by the audio engine itself (no gap or
  click at the loop point). Near-silent padding at the start and end of each file is detected and skipped.
- Browsers only allow sound after you interact, so the music starts on your first click or key press.
- **Volume:** Settings → *Music volume* slider and *mute music*, or the ♪ button next to Settings. Saved in your browser.

## Liquids: lava and water
- Lava and water share one liquid layer (stored as 1–8 for lava, 16 + 1–8 for water, so the network format didn't
  change). Water flows about twice as fast as lava.
- **Water:** you swim in it (hold jump to swim up, jump again once your head is above the surface to climb out).
  With your head under water you have **12 seconds of breath** (bubbles above your head), then you start drowning.
  Water puts out fire.
- **Slime lava is temporary:** the lava a Lava Slime leaves when it dies is its own kind of lava (stored as
  32 + level). It flows like lava, shrinks away over its last 5 seconds and evaporates in a puff of steam
  60 seconds after it appeared (flowing lava keeps the oldest time). The host times it and syncs the cleanup like
  any other lava change, so the Underworld no longer floods with slime lava. Lakes and lava falls are permanent.
- **Water + lava = obsidian:** wherever water touches lava, the lava hardens into obsidian (for everyone).
- **Buckets:** craft an Empty Bucket at an anvil (3 Iron Bars). Left-click a full tile of water or lava to scoop it,
  left-click an empty spot to pour it out. Online, the host applies bucket changes and shares the result.
- **Where water is:** about 14 still pools on cave floors, the flooded ruins, and pools in some jungle, mushroom and
  ice grottos.
- Each tile holds 0–8 units of lava. Lava falls, spreads sideways and evens out, so digging next to a lake makes it pour into your tunnel.
- **Touching it:** 40 damage every half second (minus defense), upward knockback, and you **catch fire** (5 HP/s for
  4 s). You sink slowly and can swim up by holding jump. Lava also burns mobs that aren't from the Underworld.
- **Obsidian Skull:** never catch fire, lava damage halved.
- **Lava Charm:** 7 seconds of full lava immunity, refilling when you're out of lava (shown in the status line).
- **Molten armor set:** never catch fire.
- Multiplayer: the host simulates both liquids and sends only the tiles that changed, about 5 times a second.

## Combat and gear
**Weapons**
| Weapon | Type | Notes |
| --- | --- | --- |
| Wooden / Cactus / Copper / Iron / Silver / Gold Sword | sword | 8 / 10 / 11 / 14 / 17 / 19 damage |
| Mandible Blade / Ice Blade | sword | 16 / 21 damage, slightly bigger swing |
| Mythril Broadsword | sword | 28 damage, bigger swing |
| Fiery Greatsword | sword | 40 damage, huge fiery swing |
| Iron Spear / Jungle Spear / Mythril Halberd | spear | 13 / 18 / 27 damage, long thrust |
| Wooden / Silver / Hell Bow | bow | +4 / +9 / +16 arrow damage. The Hell Bow turns every arrow into a fire arrow |
| Wooden Arrow / Flaming Arrow | ammo | 5 / 8 damage |
| Spark Wand / Mythril Staff / Inferno Staff | magic | 11 / 25 (pierces 3) / 34 (fire blast) damage · 5 / 9 / 14 mana |
| Wooden Boomerang / Mythril Chakram / Flamarang | boomerang | 10 / 24 / 32 damage, flies out and returns |
| Throwing Knife / Bomb | thrown | Bombs break blocks, but not obsidian, hellstone, mythril or chests |

**Armor sets** (wear all three pieces for the bonus; armor is drawn on your character)
| Set | Defense (helm/chest/legs) | Full-set bonus |
| --- | --- | --- |
| Cactus | 1 / 2 / 1 | +1 defense, enemies that touch you take 6 damage |
| Copper | 1 / 2 / 1 | +1 defense |
| Iron | 2 / 3 / 2 | +2 defense |
| Silver | 2 / 4 / 3 | +2 defense, +10% run speed |
| Gold | 3 / 5 / 3 | +3 defense, +10% damage |
| Mythril | 4 / 7 / 5 | +4 defense, +15% damage, +8% run speed |
| Molten (hellstone) | 6 / 9 / 7 | +5 defense, +20% damage, never catch fire |

Accessories (5 slots): Swift Boots, Spring Boots, Cloud Charm, Regen Band, Miner's Charm, Guardian Shield, Obsidian
Skull, Lava Charm. See the tooltip in game for what each one does and how to get it.

**Wood types.** Oak *Wood*, *Boreal Wood* (snow) and *Rich Mahogany* (jungle) all count as "Wood" in every recipe.
Each also makes its own planks and walls. *Cactus* makes Cactus Blocks and cactus gear.

## Mobs
- **Forest:** bunnies, birds, sheep by day · slimes and wandering eyes at night.
- **Desert:**
  - **Scorpions** chase and lunge. Drop: stinger.
  - **Vultures** circle and dive. Drop: feathers.
  - **Antlions** sit in the sand and lob sand balls. Drop: mandibles, sand.
  - **Mummies** shamble around at night. Drop: ancient cloth, bones.
- **Snow:**
  - **Arctic foxes** and **penguins** are passive. Drop: fur, meat, feathers.
  - **Ice slimes** drop gel and sometimes a frost core.
  - **Wolves** come out at night: fast, with lunges. Drop: fur, meat, sometimes a frost core.
- **Jungle:**
  - **Frogs** and **parrots** are passive.
  - **Jungle slimes** drop gel and sometimes a vine.
  - **Hornets** keep their distance and shoot stingers. Drop: stinger.
- **Caves:** skeletons. **Underworld:** fire imps (fireballs, teleporting), hellbats, lava slimes, bone serpents.
- Multiplayer: the room's host runs all mob AI (shots are synced like mobs), hits are sent to the host, and drops go
  to whoever lands the killing blow.

## Recipes
| Station | Makes |
| --- | --- |
| by hand | Torch ×4 (×8 with gel), Wood Plank ×2, Workbench, Campfire |
| Workbench | **Wooden Chest (8 any wood + 2 iron bars)**, Platforms, Door, Rope, walls, Stone Brick, wooden tools, Wooden Bow, arrows, Wooden Boomerang, Spark Wand, potions, Glowsticks, Furnace, Anvil, copper tools and armor · **Boreal Plank ×2 (1 boreal wood), Mahogany Plank ×2 (1 rich mahogany), Cactus Block (1 cactus), Sandstone Brick (2 sandstone)** · **walls ×4: boreal, mahogany, sandstone, sandstone brick, snow, ice, mud** · **Cactus Pickaxe (15 cactus), Cactus Sword (10), Cactus Helmet/Chestplate/Leggings (15/25/20)** |
| Furnace | Copper/Iron/Silver/Gold/Mythril Bars, Hell Brick, Obsidian/Hell Brick walls, Obsidian Skull |
| Anvil | Iron, silver, gold and mythril tools, weapons and armor · Chain ×10 · Hellforge · lantern, bombs, knives, accessories · **Mandible Blade (4 antlion mandibles + 2 ancient cloth + 6 copper bars)** · **Ice Blade (2 frost cores + 4 fur + 8 silver bars + 10 ice)** · **Jungle Spear (6 stingers + 6 vines + 10 rich mahogany + 4 iron bars)** |
| Hellforge | Hellstone Bar, Molten Pickaxe, Molten armor, Fiery Greatsword, Hell Bow, Flamarang, Lava Charm, Brazier |

Exact amounts are in `crafting.js` and in the in-game crafting panel.

## Replacing generated sprites with your own PNGs
Your textures in `assets/` are used as they are:
- `Background-plains.png`, `Grassblock.png`, `Dirtblock.png`, `Stone.png`, `Wood for tree.png`, `Leaves.png`,
  `Wood Door open.png`, `wood picaxe.png`, `Picaxe.png`
- `Leaves.png`'s colour tints the generated oak canopies.
- `Wood for tree.png` is the oak trunk and colours oak roots, branches and fallen logs.

Every other sprite is drawn in code (`sprites.js` and `backdrop.js`). To replace one, add a PNG with the exact name
below to `assets/` and push; it's picked up automatically.
- Items and blocks are 16×16.
- Tools and weapons point like `wood picaxe.png`: handle bottom-left, head or tip top-right.
- Mobs face right.

| Sprite | File in `assets/` |
| --- | --- |
| **Biome blocks** | `Sand.png`, `Sandstone.png`, `Snow.png`, `Ice.png`, `Mud.png`, `JungleGrass.png`, `BorealPlank.png`, `MahoganyPlank.png`, `CactusBlock.png`, `SandstoneBrick.png` |
| **Tree trunks** | `BorealTrunk.png`, `MahoganyTrunk.png`, `Cactus.png`, `CactusTop.png` (16×16; oak = your `Wood for tree.png`) |
| **Tree canopies** | `OakCanopy.png` / `OakCanopy2.png` (64×54), `PineCanopy.png` (48×92) / `PineCanopy2.png` (40×76), `JungleCanopy.png` / `JungleCanopy2.png` (80×64). The canopy sits on the top trunk tile |
| **Branches and roots** | `OakBranch.png` (20×14), `JungleBranch.png` (26×18), `BorealTwig.png` (12×8), `CactusArm.png` (16×24), `OakRoots.png` / `BorealRoots.png` / `MahoganyRoots.png` (32×8, trunk in the middle 16 px), all pointing right |
| **Ground props** | `TallGrass.png`, `FlowerRed.png`, `FlowerYellow.png`, `FlowerBlue.png`, `FlowerPink.png`, `FlowerWhite.png`, `Pebbles.png`, `DryShrub.png`, `FrostyShrub.png`, `JungleFern.png`, `Vine.png` (16×16), `FallenLog.png` (32×16) |
| **Biome walls** (drawn darker automatically) | `SandstoneWall.png`, `SnowWall.png`, `IceWall.png`, `MudWall.png`, `BorealWall.png`, `MahoganyWall.png`, `SandstoneBrickWall.png` |
| **Biome items** | `BorealWood.png`, `RichMahogany.png`, `CactusItem.png`, `VineItem.png`, `Stinger.png`, `AntlionMandible.png`, `AncientCloth.png`, `Fur.png`, `FrostCore.png`, `CactusPickaxe.png`, `CactusSword.png`, `MandibleBlade.png`, `IceBlade.png`, `JungleSpear.png`, `CactusHelmet.png`, `CactusChestplate.png`, `CactusLeggings.png` |
| **Biome mobs** | `Scorpion.png` (16×10), `Vulture.png` (18×12), `Antlion.png` (16×12), `SandBall.png` (8×8), `Mummy.png` (14×28), `ArcticFox.png` (16×10), `Penguin.png` (10×13), `IceSlime.png` (16×16), `Wolf.png` (20×13), `Frog.png` (10×8), `Parrot.png` (12×10), `JungleSlime.png` (16×16), `Hornet.png` (14×12), `StingerShot.png` (8×8, flying right) |
| **Doors** | `DoorClosed.png` (16×32), `DoorOpen.png` (16×32: the open door seen edge-on at the right side; mirrored for the other side). Generated ones take their colour from your `Wood Door open.png`, which stays the Wooden Door item icon |
| **Storage chest** | `StorageChest.png` (16×16) |
| **Underground (v1.9)** | `Spikes.png`, `Cobweb.png`, `CrackedBrick.png`, `GlowingMushroom.png`, `MushroomGrass.png`, `MushroomCap.png`, `MushroomStem.png`, `Bookshelf.png`, `SwordPedestal.png`, `Pedestal.png`, `Icicle.png`, `GoldCoin.png`, `GiantEye.png` / `GiantEyeMaw.png` (48×48, looking right), `InfernalEye.png` (36×36, looking right), `AbyssLeech.png`, `HellBolt.png`, `AbyssSeal.png`, `HellbrickBridge.png`, `WallBody.png` / `WallBodyEnraged.png` (96×320: the whole creature with its eye sockets and mouth built in; its front edge is at x=80), `FleshMass.png` (32×32 tile behind it), `WallMouthClosed.png` / `WallMouthHalf.png` / `WallMouthOpen.png` (32×44, drawn into the mouth), `RelicOfBones.png`, `CursedVoidIris.png`, `MoltenAbyssCore.png`, `AbyssalCompass.png`, `AbyssalRepeater.png`, `EyeBolt.png` (8×8), `EyeArtifact.png`, `EyeStaff.png`, `Bucket.png`, `WaterBucket.png`, `LavaBucket.png`, `ColossusSkull.png` (48×40), `ColossusJaw.png` (34×13), `ColossusRibs.png` (48×42), `ColossusRibsOpen.png` (60×42), `ColossusVertebra.png` (14×9), `ColossusBone.png` (40×10, lying flat), `ColossusHand.png` (32×30), `ColossusFist.png` (30×26), `BoneShard.png` (8×8), `Shockwave.png` (20×14), `FallingBone.png` (10×22), `BoneMark.png` (16×6) |
| **Special loot** | `Greatblade.png`, `TitanClaymore.png`, `Doombringer.png` (16×16 icons), `GreatbladeLong.png`, `TitanClaymoreLong.png`, `DoombringerLong.png`, `AncientBladeLong.png` (17×64 swing sprites, tip up, grip at y=56), `GrapplingHook.png` (item), `HookHead.png` (8×8 flying hook, pointing right), `SpelunkerCharm.png` |
| **Backgrounds** (optional, any size; sky-blue pixels become transparent) | `Background-desert.png`, `Background-snow.png`, `Background-jungle.png` (each biome's main layer, like `Background-plains.png`), `Background-hell.png` (the Underworld's far layer) |
| Pickaxes | `CopperPicaxe.png`, `GoldPicaxe.png`, `SilverPicaxe.png`, `MythrilPicaxe.png`, `MoltenPicaxe.png` (iron = your `Picaxe.png`) |
| Swords | `wood sword.png` (or `WoodSword.png`), `CopperSword.png`, `IronSword.png`, `SilverSword.png`, `GoldSword.png`, `MythrilBroadsword.png`, `FieryGreatsword.png` |
| Spears | `IronSpear.png`, `MythrilHalberd.png` |
| Bows and arrows | `WoodBow.png`, `SilverBow.png`, `HellBow.png`, `WoodenArrow.png`, `FlamingArrow.png` |
| Staffs | `SparkWand.png`, `MythrilStaff.png`, `InfernoStaff.png` |
| Boomerangs | `WoodBoomerang.png`, `MythrilChakram.png`, `Flamarang.png` |
| Hammers | `WoodHammer.png`, `IronHammer.png`, `GoldHammer.png` |
| Ores (blocks) | `CopperOre.png`, `IronOre.png`, `SilverOre.png`, `GoldOre.png`, `MythrilOre.png`, `Hellstone.png` |
| Hell / cave blocks | `Ash.png`, `Obsidian.png`, `HellBrick.png`, `MossyStone.png`, `Crystal.png`, `Lava.png` |
| Bars | `CopperBar.png`, `IronBar.png`, `SilverBar.png`, `GoldBar.png`, `MythrilBar.png`, `HellstoneBar.png` |
| Armor (per metal: Copper, Iron, Silver, Gold, Mythril, Molten) | `<Metal>Helmet.png`, `<Metal>Chestplate.png`, `<Metal>Leggings.png` |
| Building | `WoodPlank.png`, `StoneBrick.png`, `Platform.png`, `Rope.png`, `Chain.png`, `Torch.png`, `Campfire.png`, `Brazier.png`, `Mushroom.png`, `TimberBeam.png` |
| Stations | `Workbench.png`, `Furnace.png`, `Anvil.png`, `Hellforge.png` |
| Walls | `DirtWall.png`, `StoneWall.png`, `WoodWall.png`, `PlankWall.png`, `StoneBrickWall.png`, `ObsidianWall.png`, `HellBrickWall.png` |
| Chests | `Chest.png`, `ChestOpen.png`, `ShadowChest.png`, `ShadowChestOpen.png` |
| Potions and misc | `HealingPotion.png`, `ManaPotion.png`, `Lantern.png`, `Glowstick.png`, `Bomb.png`, `ThrowingKnife.png` |
| Accessories | `CloudCharm.png`, `SwiftBoots.png`, `SpringBoots.png`, `RegenBand.png`, `MinersCharm.png`, `GuardianShield.png`, `ObsidianSkull.png`, `LavaCharm.png` |
| Materials | `RawMeat.png`, `Feather.png`, `Wool.png`, `Gel.png`, `Lens.png`, `Bone.png`, `CrystalShard.png`, `DemonHorn.png`, `HellbatWing.png`, `MagmaGel.png`, `SerpentScale.png` |
| Surface/cave mobs | `Bunny.png`, `Bird.png`, `Slime.png`, `Sheep.png` (24×16), `WanderingEye.png`, `Skeleton.png` (12×28) |
| Underworld mobs | `FireImp.png`, `Hellbat.png` (16×12), `LavaSlime.png`, `BoneSerpentHead.png` / `BoneSerpentBody.png`, `Fireball.png` (8×8) |

The browser console prints this table on every load. The 404 errors you see there for these names are expected:
the game checks for each optional file and uses the drawn sprite when it isn't there.

## Files (no build step, loaded in this order)
- `index.html`: page, HUD (minimap, room code, bars), panels, Photon SDK loader. Bump the `?v=` numbers on every update.
- `config.js`: Photon `APP_ID`, `APP_VERSION`, `REGION`, `MAX_PLAYERS`, and `WORLD_CONFIG` (world width and height).
- `accessories.js`: accessory effects, armor set bonuses, armor colors.
- `items.js`: tiles, walls, items, armor sets, tooltips, starting inventory.
- `crafting.js`: every recipe, ingredient groups ("any wood"), chest loot tables.
- `sprites.js`: generated pixel art (blocks, trees, props, items, mobs) and the override list.
- `assets.js`: loads your PNGs, overrides, optional backgrounds and the generated sprites.
- `structures.js`: every structure builder, including the pyramid and desert ruins.
- `biomes.js`: biome definitions (blocks, trees, mobs, colors), biome strips from the seed, blend weights.
- `worldGen.js`: seeded terrain per biome, layers, caves, cave entrances, ores, lava lakes, structures, trees, ground props.
- `liquids.js`: flowing lava (active-cell simulation, host-authoritative, delta sync).
- `npcs.js`: shopkeepers: house validation, shop stock, item values (the NPCs themselves run as mobs).
- `audio.js`: day/night background music, crossfade, autoplay unlock, volume and mute.
- `lighting.js`: sunlight, light sources, lava glow, the bright crimson-lit Underworld, the darkness overlay.
- `chunks.js`: chunked tile rendering (16×16-tile chunks cached as images, rebuilt only when something in them changes).
- `backdrop.js`: sky gradient, stars, moon phases, sun, clouds, aurora, biome parallax layers, the Underworld backdrop.
- `mapUI.js`: the map picture, fog of war (saved and shared), the minimap and the M world map.
- `character.js`: your saved look (`localStorage`, versioned key, safe defaults), the customization panel, the animation
  state machine and the layered character drawing.
- `drops.js`: dropped items lying in the world (physics, magnet, pickup, sync data).
- `storage.js`: storage chest contents and the one-player-at-a-time lock.
- `mobs.js`: mob types and AI (walkers, slimes, flyers, turrets, shots), biome spawning, snapshots, drawing.
- `network.js`: Photon rooms and events (edits incl. doors, swings, damage, projectiles, mobs, time, lava, world sync,
  `LOOK` appearance, `CHEST` / `CHEST_LOCK` storage chests, `DROP` / `DROP_REQ` / `DROP_TAKE` dropped items, `SHRINE_PULL` / `SHRINE_GIVE` the sword in the stone, `LIQUID_EDIT` bucket changes). `STATE` also carries the animation state and the grappling hook position..
- `ui.js`: hotbar, inventory, equipment, crafting, settings, room code, HP/mana/status.
- `main.js`: player, physics (climbing, lava, ice, grappling hook), doors, items, weapons (incl. giant swords),
  day/night, chests, rendering order, trees and props, input, network glue.

**Performance**
- Tiles are drawn from cached chunks. Only chunks on screen are built, at most 220 are kept, and they are rebuilt
  only when an edit touches them.
- Lighting, lava, mobs, swaying props and canopies only work on what's near the camera or the players.
- The world map is a picture updated per edited tile.
- World generation takes about 0.1–0.15 s for 2400×300.
- Joining players get the seed, the size and only the edits (blocks, walls, lava) plus the explored map
  (about 7.5 KB), not the whole world.
- In testing: 1–3 ms per frame, including at zoom 1 on a large window.

## Test locally
Serve the folder (browsers block some features on `file://`, e.g. making the sky of `Background-plains.png` transparent):

```
python -m http.server 8000
```

Open http://localhost:8000. For multiplayer, open it in two tabs: create a room in one and join from the other.
Settings → *Give test materials* and *Teleport to the Underworld* help you try content quickly.

## Deploy to GitHub Pages
1. Bump the `?v=` numbers in `index.html` (now `?v=12`) so players get the new files.
2. If you changed what goes over the network or the world generation, bump `APP_VERSION` in `config.js` (now `1.7`).
3. Commit and push to `main`. Pages serves the repo root at https://fancychleb615.github.io/Freeraria-pages/ within a few minutes.
