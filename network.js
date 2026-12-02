// Photon Realtime networking (up to 5 players per room).
// Event codes:
//   1 STATE      player position, facing, held item, armor, HP, PvP flag (15x per second)
//   2 TILES      batch of edits [[x, y, id, layer], ...]  layer 0 = block, 1 = background wall
//   3 WORLD      seed + every edit so far, sent by the Master Client to a new player
//                { seed, mods: [[x, y, tileId]], wmods: [[x, y, wallId]] }
//   4 SWING      { k: "pickaxe" | "hammer" | "sword" | "spear" | "bow" | "staff" | "boomerang" | "throw", i: icon, a: aim angle, f: facing, d: duration, s: size }
//   5 DAMAGE     { t: target actor, dmg, kx, ky, by: attacker name }
//   6 REQ_WORLD  new player asks the Master Client for the world
//   7 PROJ       projectile { k: kind (bomb, knife, glowstick, arrow, fireArrow, spark, mythrilBolt, infernoBolt, boomerang), x, y, vx, vy, i: icon }
//   8 MSG        chat-style notice { text }
//   9 MOBS       Master Client -> all: mob snapshot { m: [[id, type, x, y, vx, vy, hp, facing, onGround], ...] }
//  10 MOB_HIT    player -> Master Client: { id, dmg, kx, ky }
//  11 MOB_DIE    Master Client -> all: { id, t: type, x, y, k: killer actor, d: [[item, n], ...] } (killer gets the drops)
//  12 TIME       clock { tod: days + time of day } (Settings > skip to day/night)
//  14 LOOK       a player's appearance { lk: [skin, eyes, hair, hairStyle, shirt, pants, shoes] },
//                sent when joining, when someone else joins and when it changes
//  15 CHEST      one storage-chest slot changed { i: tile index, s: slot, v: [itemId, count] | 0 }
//  16 CHEST_LOCK a player opened (o: 1) or closed (o: 0) a storage chest { i }
//  17 DROP       an item was dropped into the world { d: [id, itemId, count, x, y, vx, vy, owner] }
//  18 DROP_REQ   "I'd like to pick this up" { id }, sent to the Master Client only
//  19 DROP_TAKE  the Master Client's answer to everyone { id, a: who got it (0 = expired), i, n }
//  20 SHRINE_PULL "I'm pulling the sword out of this stone" { x, y }, sent to the Master Client only
//  21 SHRINE_GIVE the Master Client's answer to everyone { a: who got it, i: item, x, y }
//  22 LIQUID_EDIT a bucket scooped or poured liquid { x, y, v: raw cell value }, sent to the Master Client
//                 (who runs the liquid simulation and broadcasts the result as LIQUID)
//   (liquid values: 0 empty, 1-8 lava, 17-24 water: 16 + level)
//  25 ALTAR_PLACE  "I'm placing an artifact on this Hell Sanctum pedestal" { x, y }, sent to the Master Client
//  26 ALTAR_OK     the Master Client's answer to everyone { a: who, x, y, i: item } (the pedestal itself changes
//                  as a TILES edit; the placer only gives up the artifact once this arrives)
//  27 RITUAL       all three artifacts are in: play the opening effects { x, y } (the seal opening and the boss
//                  arrive as TILES edits and mobs)
//  28 BOSS_FLAG  a boss was beaten for the first time in this world { b: "boneColossus" | "giantEye" | "abyssWall" }
//                  (unlocks shopkeepers / stock; WORLD also carries bd: the list, for joiners and world saves)
//  30 CHAT_REQ   a player's chat message, sent to the Master Client only { text }
//  29 CHAT       the Master Client relays it to everyone after filtering + rate limiting { a: author, text }
//                (receivers only accept CHAT from the Master Client, and filter it again themselves)
//  24 MAP_MARK    an Ancient Compass pinned a Sword Shrine on the map { x, y, k: "arena" } (to everyone)
//   (WORLD also carries mk: [[x, y], ...] map markers, for players who join)
//  23 EYE_SUMMON  a player used a boss summon { x, y, b: "giantEye" (Cursed Eye Artifact, night only) |
//                 "boneColossus" (Ancient Skull: x, y = the empty shrine pedestal tile) }, sent to the Master Client, who spawns it (then it syncs like any mob)
//                 (the pedestal change travels as a TILES edit; the Bone Colossus as mobs)
//   (WORLD also carries ct: storage chest contents and dr: dropped items)
//   (STATE also carries as: animation state index and hk: [hookX, hookY, latched] or 0;
//    door open/close travels as ordinary TILES edits)
//  13 LIQUID     Master Client -> all: lava levels that changed { c: [[tileIndex, level 0-8], ...] }
//   (WORLD also carries lmods: [[tileIndex, level]] so joiners see lava that has flowed,
//    W/H: the world size, and ex: the explored-map bits so joiners share the host's map)
(function () {
  const EV = { STATE: 1, TILES: 2, WORLD: 3, SWING: 4, DAMAGE: 5, REQ_WORLD: 6, PROJ: 7, MSG: 8, MOBS: 9, MOB_HIT: 10, MOB_DIE: 11, TIME: 12, LIQUID: 13, LOOK: 14,
               CHEST: 15, CHEST_LOCK: 16, DROP: 17, DROP_REQ: 18, DROP_TAKE: 19,
               SHRINE_PULL: 20, SHRINE_GIVE: 21, LIQUID_EDIT: 22, EYE_SUMMON: 23, MAP_MARK: 24,
               ALTAR_PLACE: 25, ALTAR_OK: 26, RITUAL: 27, BOSS_FLAG: 28, CHAT: 29, CHAT_REQ: 30 };

  function isConfigured() {
    const id = window.PHOTON_CONFIG && window.PHOTON_CONFIG.APP_ID;
    return !!id && id.indexOf("YOUR_PHOTON_APP_ID") === -1;
  }
  function available() { return !!(window.Photon && window.Photon.LoadBalancing); }

  function create(handlers) {
    const P = window.Photon;
    const LBC = P.LoadBalancing.LoadBalancingClient;
    const cfg = window.PHOTON_CONFIG;
    const lbc = new LBC(P.ConnectionProtocol.Wss, cfg.APP_ID, cfg.APP_VERSION);
    lbc.setLogLevel && lbc.setLogLevel(P.LogLevel ? P.LogLevel.WARN : 2);
    // Use the normal HTTPS port (443) instead of Photon's default 19093.
    // Many school/work/public networks block 19093; connecting to the
    // NameServer on 443 makes Photon hand out master/game servers on 443 too.
    lbc.setNameServerAddress("wss://ns.photonengine.io:443");

    let pending = null;
    let worldReceived = false;
    let reqTimer = null;

    const net = {
      lbc,
      roomName: "",
      get actorNr() { return lbc.myActor() ? lbc.myActor().actorNr : 0; },
      masterActor() { return lbc.isJoinedToRoom() ? lbc.myRoomMasterActorNr() : 0; },
      isMaster() { return lbc.isJoinedToRoom() && lbc.myRoomMasterActorNr() === lbc.myActor().actorNr; },
      playerCount() { return lbc.isJoinedToRoom() ? lbc.myRoomActorCount() : 0; },
      maxPlayers: cfg.MAX_PLAYERS || 5,
      connected() { return lbc.isJoinedToRoom(); },
      start(mode, room) {
        pending = { mode, room };
        net.roomName = room;
        handlers.onStatus("Connecting to Photon (" + cfg.REGION + ")...");
        lbc.connectToRegionMaster(cfg.REGION);
      },
      send(code, data, targetActor) {
        if (!lbc.isJoinedToRoom()) return;
        lbc.raiseEvent(code, data, targetActor ? { targetActors: [targetActor] } : {});
      },
      sendState(s) { net.send(EV.STATE, s); },
      sendTiles(list) { if (list.length) net.send(EV.TILES, { c: list }); },
      sendSwing(s) { net.send(EV.SWING, s); },
      sendDamage(d) { net.send(EV.DAMAGE, d, d.t); },
      sendProj(p) { net.send(EV.PROJ, p); },
      sendMsg(text, kind) { net.send(EV.MSG, { text, kind }); },
      sendChat(c) { net.send(EV.CHAT, c); },
      sendChatReq(text) { net.send(EV.CHAT_REQ, { text }, lbc.myRoomMasterActorNr()); },
      sendMobs(m) { net.send(EV.MOBS, { m }); },
      sendMobHit(h) { net.send(EV.MOB_HIT, h, lbc.myRoomMasterActorNr()); },
      sendMobDie(d) { net.send(EV.MOB_DIE, d); },
      sendTime(tod) { net.send(EV.TIME, { tod }); },
      sendLiquid(list) { if (list.length) net.send(EV.LIQUID, { c: list }); },
      sendLook(lk) { net.send(EV.LOOK, { lk }); },
      sendChest(c) { net.send(EV.CHEST, c); },
      sendChestLock(c) { net.send(EV.CHEST_LOCK, c); },
      sendDrop(d) { net.send(EV.DROP, { d }); },
      sendDropReq(id) { net.send(EV.DROP_REQ, { id }, lbc.myRoomMasterActorNr()); },
      sendDropTake(t) { net.send(EV.DROP_TAKE, t); },
      sendShrinePull(p) { net.send(EV.SHRINE_PULL, p, lbc.myRoomMasterActorNr()); },
      sendShrineGive(g) { net.send(EV.SHRINE_GIVE, g); },
      sendMapMark(m) { net.send(EV.MAP_MARK, m); },
      sendAltarPlace(p) { net.send(EV.ALTAR_PLACE, p, lbc.myRoomMasterActorNr()); },
      sendAltarOk(g) { net.send(EV.ALTAR_OK, g); },
      sendRitual(r) { net.send(EV.RITUAL, r); },
      sendBossFlag(f) { net.send(EV.BOSS_FLAG, f); },
      sendEyeSummon(p) { net.send(EV.EYE_SUMMON, p, lbc.myRoomMasterActorNr()); },
      sendLiquidEdit(e) { net.send(EV.LIQUID_EDIT, e, lbc.myRoomMasterActorNr()); },
      leave() { try { lbc.disconnect(); } catch (e) { /* ignore */ } }
    };

    lbc.onStateChange = function (state) {
      if (state === LBC.State.JoinedLobby && pending) {
        const p = pending; pending = null;
        if (p.mode === "create") {
          handlers.onStatus("Creating room \"" + p.room + "\"...");
          lbc.createRoom(p.room, { maxPlayers: net.maxPlayers });
        } else {
          handlers.onStatus("Joining room \"" + p.room + "\"...");
          lbc.joinRoom(p.room);
        }
      } else if (state === LBC.State.Disconnected) {
        handlers.onStatus("Disconnected from Photon.");
        handlers.onDisconnect && handlers.onDisconnect();
      } else if (state !== LBC.State.Joined) {
        handlers.onStatus("Photon: " + LBC.StateToName(state) + "...");
      }
    };

    lbc.onError = function (code, msg) {
      console.warn("[Freeraria] Photon error", code, msg);
      let text = "Photon error " + code + ": " + msg;
      if (code >= 1001 && code <= 3005) {
        text += ". Your network, firewall, antivirus or a browser extension may be blocking the game. Try again, or try another network (e.g. phone hotspot).";
      }
      handlers.onStatus(text);
      handlers.onFail && handlers.onFail(text);
    };

    lbc.onOperationResponse = function (errorCode, errorMsg, code) {
      if (!errorCode) return;
      console.warn("[Freeraria] Photon operation failed", code, errorCode, errorMsg);
      let text = errorMsg || ("error " + errorCode);
      if (errorCode === 32758) text = "No room with that name. Check the spelling or create it.";
      if (errorCode === 32765) text = "That room is full (" + net.maxPlayers + " players max).";
      if (errorCode === 32766) text = "A room with that name already exists. Pick another name or join it.";
      handlers.onStatus(text);
      handlers.onFail && handlers.onFail(text);
    };

    lbc.onJoinRoom = function (createdByMe) {
      net.roomName = lbc.myRoom().name;
      if (createdByMe) {
        handlers.onReady({ host: true, room: net.roomName });
      } else {
        handlers.onStatus("Joined. Downloading world from host...");
        const ask = () => {
          if (worldReceived || !lbc.isJoinedToRoom()) return;
          net.send(EV.REQ_WORLD, {}, lbc.myRoomMasterActorNr());
          reqTimer = setTimeout(ask, 2000);
        };
        ask();
      }
    };

    lbc.onActorJoin = function (actor) {
      if (actor.actorNr !== net.actorNr) handlers.onPeerJoin && handlers.onPeerJoin(actor.actorNr);
    };
    lbc.onActorLeave = function (actor) { handlers.onPeerLeave && handlers.onPeerLeave(actor.actorNr); };

    lbc.onEvent = function (code, content, actorNr) {
      switch (code) {
        case EV.STATE: handlers.onState(actorNr, content); break;
        case EV.TILES: handlers.onTiles(content.c || [], actorNr); break;
        case EV.SWING: handlers.onSwing(actorNr, content); break;
        case EV.DAMAGE: handlers.onDamage(content, actorNr); break;
        case EV.PROJ: handlers.onProj(actorNr, content); break;
        case EV.MSG: handlers.onMsg(content.text, actorNr, content.kind); break;
        case EV.CHAT: handlers.onChat(content, actorNr); break;
        case EV.CHAT_REQ: handlers.onChatReq(content.text, actorNr); break;
        case EV.MOBS: handlers.onMobs(content.m || [], actorNr); break;
        case EV.MOB_HIT: handlers.onMobHit(content, actorNr); break;
        case EV.MOB_DIE: handlers.onMobDie(content, actorNr); break;
        case EV.TIME: if (actorNr === lbc.myRoomMasterActorNr()) handlers.onTime(content.tod, actorNr); break;   // only the host sets the clock
        case EV.LIQUID: handlers.onLiquid(content.c || [], actorNr); break;
        case EV.LOOK: if (handlers.onLook) handlers.onLook(actorNr, content.lk); break;
        case EV.CHEST: handlers.onChest(content, actorNr); break;
        case EV.CHEST_LOCK: handlers.onChestLock(content, actorNr); break;
        case EV.DROP: handlers.onDrop(content.d, actorNr); break;
        case EV.DROP_REQ: handlers.onDropReq(content.id, actorNr); break;
        case EV.DROP_TAKE: handlers.onDropTake(content, actorNr); break;
        case EV.SHRINE_PULL: handlers.onShrinePull(content, actorNr); break;
        case EV.SHRINE_GIVE: handlers.onShrineGive(content, actorNr); break;
        case EV.LIQUID_EDIT: handlers.onLiquidEdit(content, actorNr); break;
        case EV.EYE_SUMMON: handlers.onEyeSummon(content, actorNr); break;
        case EV.MAP_MARK: handlers.onMapMark(content, actorNr); break;
        case EV.ALTAR_PLACE: handlers.onAltarPlace(content, actorNr); break;
        case EV.ALTAR_OK: handlers.onAltarOk(content, actorNr); break;
        case EV.RITUAL: handlers.onRitual(content, actorNr); break;
        case EV.BOSS_FLAG: handlers.onBossFlag(content, actorNr); break;
        case EV.REQ_WORLD:
          if (net.isMaster()) net.send(EV.WORLD, handlers.getWorldForSync(), actorNr);
          break;
        case EV.WORLD:
          if (worldReceived) break;
          worldReceived = true;
          clearTimeout(reqTimer);
          handlers.onWorld(content);
          handlers.onReady({ host: false, room: net.roomName });
          break;
      }
    };

    return net;
  }

  window.Net = { EV, create, isConfigured, available };
})();
