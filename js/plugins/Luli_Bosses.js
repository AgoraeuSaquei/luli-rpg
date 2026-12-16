/*:
 * @target MZ
 * @plugindesc Chefes da Fortaleza, Templo Desértico, Mina e Templo Frondoso no mapa.
 */
(() => {
    "use strict";
    const core = window.LuliEngine;
    const names = ["Capitã da Vigília", "Guardião do Sol Partido", "Coração da Mina", "Guardiã das Raízes"];
    const maps = [7, 20, 21, 22];
    const shadeRegion = 61;
    const tags = new WeakMap();

    function type(event) {
        const data = event.event();
        if (!tags.has(data)) {
            const tag = (data.note || "").match(/<Luli Boss: (captain|sun|mine|roots|root|ogre)>/);
            tags.set(data, tag?.[1] || "");
        }
        return tags.get(data);
    }

    function progress() {
        const data = core.data();
        if (!data.bossVictories) data.bossVictories = {};
        return data.bossVictories;
    }

    function unlocked(index) {
        return index === 0 || !!progress()[maps[index - 1]];
    }

    function defeated(enemy, state) {
        const kind = type(enemy.event);
        if (!kind) return false;
        enemy.event._luliBossPose = null;
        if (kind === "root") return true;
        if (kind === "ogre") {
            progress()[35] = true;
            return false;
        }
        const mapId = state.id;
        if (maps.includes(mapId)) progress()[mapId] = true;
        return false;
    }

    function rootsAlive(state) {
        return [...state.enemies.values()].some(enemy => !enemy.dead && !enemy.event._erased && type(enemy.event) === "root");
    }

    function damage(state, enemy, value, show) {
        const kind = type(enemy.event);
        if (!kind || kind === "root" || value <= 0) return value;
        if (kind === "roots" && rootsAlive(state)) {
            show("Ataque as raízes!");
            return 0;
        }
        const phase = enemy.boss?.phase;
        if (kind === "sun") {
            if ($gameMap.regionId(enemy.event.x, enemy.event.y) !== shadeRegion) return Math.max(1, Math.round(value * 0.4));
        }
        if (phase === "open") return Math.round(value * 1.5);
        return kind === "mine" ? Math.max(1, Math.round(value * 0.4)) : value;
    }

    function line(event, direction, length, api) {
        const tiles = [];
        let {x, y} = event;
        for (let i = 0; i < length && !api.wall(x, y, direction); i++) {
            const next = api.step(x, y, direction);
            if (api.solid(next.x, next.y)) break;
            tiles.push(next);
            ({x, y} = next);
        }
        return tiles;
    }

    function area(event, radius, api) {
        const tiles = [{x: event.x, y: event.y}];
        const visited = new Set([event.x + "," + event.y]);
        for (let i = 0; i < tiles.length; i++) {
            const tile = tiles[i];
            for (const d of [2, 4, 6, 8]) {
                if (api.wall(tile.x, tile.y, d)) continue;
                const next = api.step(tile.x, tile.y, d);
                const key = next.x + "," + next.y;
                if (!visited.has(key) && api.dist(event, next) <= radius) {
                    visited.add(key);
                    tiles.push(next);
                }
            }
        }
        return tiles;
    }

    const moves = {
        ogre: ["Abalo da floresta!", 72, 3, "area", 1.2],
        captain: ["Vai investir!", 46, 4, "line", 1.15],
        sun: ["Golpe solar!", 58, 3, "area", 1.1],
        mine: ["Vai tremer!", 65, 3, "area", 1.2],
        roots: ["Raízes à vista!", 50, 2, "area", 1.1]
    };

    function update(state, enemy, api) {
        const ev = enemy.event;
        const kind = type(ev);
        if (!kind) return false;
        if (kind === "root") return true;
        if (!enemy.boss) enemy.boss = { phase: "idle", ticks: 0, tiles: [] };
        const phase = enemy.boss;
        const distance = api.dist(ev, $gamePlayer);
        if (phase.phase === "windup") {
            if (--phase.ticks > 0) return true;
            if (phase.tiles.some(tile => $gamePlayer.pos(tile.x, tile.y))) api.hurt(moves[kind][4]);
            if (kind === "captain" && phase.tiles.length) {
                const landing = phase.tiles.find(tile => $gamePlayer.pos(tile.x, tile.y)) ||
                    phase.tiles[phase.tiles.length - 1];
                if (!$gamePlayer.pos(landing.x, landing.y)) ev.locate(landing.x, landing.y);
            }
            ev._luliBossPose = 2;
            phase.phase = "open";
            phase.ticks = kind === "mine" ? 105 : 85;
            phase.tiles = [];
            if (kind !== "sun" || $gameMap.regionId(ev.x, ev.y) === shadeRegion) api.show("Vulnerável!");
            return true;
        }
        if (phase.phase === "open") {
            if (--phase.ticks > 0) {
                if (phase.ticks === 65) ev._luliBossPose = 0;
                return true;
            }
            phase.phase = "idle";
            ev._luliBossPose = 0;
        }
        if (kind === "ogre" && distance > 14 && ev.pos(enemy.home.x, enemy.home.y)) return true;
        if (distance > 14) {
            if (!ev.pos(enemy.home.x, enemy.home.y)) api.chase(enemy.home);
            return true;
        }
        const [warning, ticks, range, shape] = moves[kind];
        const diagonal = kind === "captain" && ev.x !== $gamePlayer.x && ev.y !== $gamePlayer.y;
        if (distance > range || diagonal || ev.isMoving()) {
            if (distance > range || diagonal) api.chase($gamePlayer);
            return true;
        }
        ev.turnTowardCharacter($gamePlayer);
        const tiles = shape === "line" ? line(ev, ev.direction(), range, api) : area(ev, range, api);
        if (!tiles.length) return true;
        phase.phase = "windup";
        phase.ticks = ticks;
        phase.tiles = tiles;
        ev._luliBossPose = 1;
        api.show(warning);
        return true;
    }

    function draw(state, bitmap, screen) {
        const w = $gameMap.tileWidth();
        const h = $gameMap.tileHeight();
        if (state.id === maps[1] && !progress()[maps[1]]) {
            for (const [x, y] of [[2,7],[2,8],[2,9],[3,7],[3,8],[3,9],[4,7],[4,8],[4,9]]) {
                if ($gameMap.regionId(x,y) !== shadeRegion) continue;
                const point = screen(x,y);
                bitmap.fillRect(point.x - w / 2, point.y - h / 2, w, h, "rgba(60,52,105,0.37)");
            }
        }
        for (const enemy of state.enemies.values()) {
            if (enemy.dead || enemy.event._erased) continue;
            for (const tile of enemy.boss?.tiles || []) {
                const point = screen(tile.x, tile.y);
                bitmap.fillRect(point.x - w / 2 + 2, point.y - h / 2 + 2, w - 4, h - 4, "rgba(230,93,52,0.34)");
                bitmap.strokeRect(point.x - w / 2 + 2, point.y - h / 2 + 2, w - 4, h - 4, "#ffb77a");
            }
        }
    }

    const nativePattern = Game_Event.prototype.pattern;
    Game_Event.prototype.pattern = function() {
        return this._luliBossPose ?? nativePattern.call(this);
    };
    // O jogador conserva uma peça. Cada melhoria troca a versão do banco de dados.
    const cloakIds = [104,105,106,107,108,109];
    const tailoring = [400,750,1200];
    const cloakStory = () => core.data().corazonStory;
    const cloakActor = () => $gameActors.actor(1);
    function ownedCloak() {
        return cloakIds.map(id => $dataArmors[id]).find(item => item && $gameParty.hasItem(item,true));
    }
    function pendingGift() {
        const story = cloakStory();
        return !!(story?.ogreDefeated && story.guildMember && !story.cloakReceived);
    }
    function giveCloak() {
        if (!pendingGift()) return;
        if (!ownedCloak()) $gameParty.gainItem($dataArmors[104],1);
        if (ownedCloak()) cloakStory().cloakReceived = true;
    }
    function quote() {
        const item = ownedCloak();
        if (!item || !cloakStory()?.cloakReceived) return {error:"Retire seu manto na Guilda."};
        const level = cloakIds.indexOf(item.id);
        if (level >= 3) return {error:"Seu manto já está no nível máximo."};
        const required = [0,2,4][level];
        const wins = maps.filter(id => progress()[id]).length;
        if (wins < required) return {error:"Vença "+required+" chefes de Frutália.\nVitórias atuais: "+wins+"."};
        return {item,level,cost:tailoring[level]};
    }
    function upgradeCloak(option) {
        const {error,item,level,cost} = quote();
        if (error) return error;
        if (!Number.isInteger(option) || option < 0 || option > (level===2 ? 2 : 0)) return "Escolha uma melhoria válida.";
        if ($gameParty.gold() < cost) return "Você precisa de "+cost+" G.";
        const actor = cloakActor(), slot = actor.equips().indexOf(item);
        const target = $dataArmors[cloakIds[level+1+option]];
        if (!target || (slot >= 0 && (!actor.canEquip(target) || !actor.isEquipChangeOk(slot)))) return "Não consigo ajustar essa peça agora.";
        if (slot >= 0) actor.forceChangeEquip(slot,target);
        else {
            $gameParty.loseItem(item,1);
            $gameParty.gainItem(target,1);
        }
        $gameParty.loseGold(cost);
        return target.name+" pronto!\n"+target.description;
    }
    function tailor(interpreter) {
        const {error,level,cost} = quote();
        $gameMessage.setSpeakerName("Alfaiate");
        if (error) error.split("\n").forEach(line => $gameMessage.add(line));
        else {
            const final = level===2;
            $gameMessage.add("Manto da Guardiã +"+(level+1)+" por "+cost+" G.");
            $gameMessage.add("DEF +"+(9+level)+" e MAG +2.");
            if (final) $gameMessage.add("Escolha um bônus permanente.");
            const options = final ? ["Físico (+3 DEF)","Magia (−20% de dano mágico)","Vitalidade (+80 PV)","Agora não"] : ["Aprimorar","Agora não"];
            const cancel = options.length-1;
            $gameMessage.setChoices(options,cancel,cancel);
            $gameMessage.setChoiceCallback(index => {
                if (index !== cancel) interpreter._cloakResult = upgradeCloak(index);
            });
        }
        interpreter.setWaitMode("message");
    }
    function tailorResult(interpreter) {
        if (!interpreter._cloakResult) return;
        $gameMessage.setSpeakerName("Alfaiate");
        for (const line of interpreter._cloakResult.split("\n")) $gameMessage.add(line);
        delete interpreter._cloakResult;
        interpreter.setWaitMode("message");
    }
    core.cloak = {pendingGift,giveCloak,tailor,tailorResult,upgradeCloak,
        received:()=>!!cloakStory()?.cloakReceived,
        damage(actor,enemyId,value) {
            // Fantasma, Diabrete, Assombração, Guardião do Sol e Guardiã das Raízes.
            if (![9,14,15,17,19].includes(enemyId) || !actor.isEquipped($dataArmors[108])) return value;
            return Math.max(1,Math.round(value*0.8));
        }
    };
    const startCloakScene = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function() {
        startCloakScene.call(this);
        if ($gameMap.mapId() !== 35 || !pendingGift() || $gameMap.isEventRunning()) return;
        const event = $gameMap.event(24);
        if (event?._pageIndex === 3 && $gameMap.distance(37,62,$gamePlayer.x,$gamePlayer.y) <= 8) event.start();
    };
    // Viagens da Guilda de Corazon. A passagem inclui a volta pela saída da área.
    const routes = [
        {id:7,  name:"Fortaleza",         fare:50,   x:11,y:43, exits:[35]},
        {id:20, name:"Templo Desértico",  fare:250,  x:14,y:23, exits:[14,15,16]},
        {id:21, name:"Mina",              fare:500,  x:18,y:36, exits:[15]},
        {id:22, name:"Templo Frondoso",   fare:1000, x:12,y:23, exits:[19]},
        {id:35, name:"Floresta do Ogro",  fare:0,    x:1, y:12, exits:[25,26,27,28,29]}
    ];
    function captainAvailable() {
        const story = core.data().corazonStory;
        return !!(story?.guildMember && story.ogreDefeated);
    }
    function canVisit(route) {
        return captainAvailable() && (route.id === 35 || !!progress()[route.id]);
    }
    function captainLine(interpreter, lines) {
        $gameMessage.setFaceImage("Aldeos_novos",0);
        $gameMessage.setSpeakerName("Capitão Carlinhos");
        for (const line of lines) $gameMessage.add(line);
        interpreter.setWaitMode("message");
    }
    core.guildTravel = {
        choose(interpreter) {
            delete interpreter._guildDestination;
            if (!captainAvailable() || $gameMap.mapId() !== 26) return;
            const available = routes.filter(canVisit);
            captainLine(interpreter, [
                "Ora, Luli! Agora você é da Guilda!",
                "A passagem custa metade do preço",
                "e inclui a volta. Pra onde vamos?"
            ]);
            const choices = available.map(r => r.name + " · " + (r.fare ? r.fare+" G" : "Grátis"));
            choices.push("Agora não");
            const cancel = available.length;
            $gameMessage.setChoices(choices,cancel,cancel);
            $gameMessage.setChoiceCallback(i => {
                if (available[i]) interpreter._guildDestination = available[i].id;
            });
        },
        depart(interpreter) {
            const route = routes.find(r => r.id === interpreter._guildDestination);
            delete interpreter._guildDestination;
            if (!route || !canVisit(route) || $gameMap.mapId() !== 26 || $gamePlayer.isTransferring()) return;
            if ($gameParty.gold() < route.fare) {
                captainLine(interpreter, ["Faltam "+(route.fare-$gameParty.gold())+" G para essa viagem."]);
                return;
            }
            if (route.fare) $gameParty.loseGold(route.fare);
            core.data().corazonStory.guildTrip = route.id;
            $gamePlayer.reserveTransfer(route.id,route.x,route.y,route.id===35?6:8,0);
            interpreter.setWaitMode("transfer");
        }
    };
    const captainPage = Game_Event.prototype.findProperPageIndex;
    Game_Event.prototype.findProperPageIndex = function() {
        if (this._mapId===26 && this._eventId===6 && !captainAvailable()) return -1;
        return captainPage.call(this);
    };
    const guildTransfer = Game_Interpreter.prototype.command201;
    Game_Interpreter.prototype.command201 = function(params) {
        const trip = core.data().corazonStory?.guildTrip;
        if (trip && trip === $gameMap.mapId() && this.isOnCurrentMap() && params[0]===0 &&
            params[1]===(trip===35?34:6) && routes.some(r=>r.id===trip && r.exits.includes(this.eventId()))) {
            return guildTransfer.call(this,[0,26,6,16,8,0]);
        }
        return guildTransfer.call(this,params);
    };
    const guildSetup = Game_Map.prototype.setup;
    Game_Map.prototype.setup = function(id) {
        const story = core.data().corazonStory;
        if (story?.guildTrip && story.guildTrip !== id) delete story.guildTrip;
        guildSetup.call(this,id);
    };
    core.on("playerDefeated", () => {
        const story = core.data().corazonStory;
        if (story) delete story.guildTrip;
    });
    function joinCorazon() {
        const data = core.data();
        const story = data.corazonStory || (data.corazonStory = {});
        story.ogreDefeated = true;
        story.guildMember = true;
    }
    // Saves anteriores à abertura da trilha podem ter sido feitos na cidade.
    // A floresta foi movida do mapa 33 para o 35. Migrar apenas saves antigos.
    // O mapa 33 agora pertence à Patrulha. Novas partidas já usam a floresta no 35.
    const initPatrol = Game_System.prototype.initialize;
    Game_System.prototype.initialize = function() {
        initPatrol.call(this);
        this._luliEngine = this._luliEngine || {};
        this._luliEngine.trevoMigrated = true;
    };
    const loadBeforeTrevo = DataManager.extractSaveContents;
    DataManager.extractSaveContents = function(contents) {
        loadBeforeTrevo.call(this,contents);
        const data = core.data();
        if (data.trevoMigrated) return;
        const story = data.corazonStory;
        if (story?.guildTrip === 33) story.guildTrip = 35;
        if (data.safe?.map === 33) data.safe.map = 35;
        for (const entries of [data.bossVictories,data.world?.regions]) {
            if (entries?.[33]) {
                entries[35] = entries[35] || entries[33];
                delete entries[33];
            }
        }
        for (const entries of [data.spawns,data.world?.nodes]) {
            for (const key of Object.keys(entries || {})) {
                if (!key.startsWith("33:")) continue;
                const dest = "35:"+key.slice(3);
                if (!entries[dest]) entries[dest] = {...entries[key],map:35};
                delete entries[key];
            }
        }
        const switches = $gameSelfSwitches._data;
        for (const key of Object.keys(switches)) {
            if (!key.startsWith("33,")) continue;
            switches["35,"+key.slice(3)] = switches[key];
            delete switches[key];
        }
        if (story?.ogreDefeated) {
            progress()[35] = true;
            switches["35,24,B"] = true;
        }
        if ($gameMap.mapId() === 33) {
            $gameMap._mapId = 35;
            for (const event of $gameMap.events()) event._mapId = 35;
            if ($gameMap._interpreter._mapId === 33) $gameMap._interpreter._mapId = 35;
        }
        if ($gamePlayer._newMapId === 33) $gamePlayer._newMapId = 35;
        data.trevoMigrated = true;
    };
    const createForestSprites = Scene_Map.prototype.createDisplayObjects;
    Scene_Map.prototype.createDisplayObjects = function() {
        const map = $gameMap.mapId();
        if (map === 26 && $dataMap.events[6]) {
            if (!$gameMap.event(6)) $gameMap._events[6] = new Game_Event(26,6);
            else $gameMap.event(6).refresh();
        }
        if ([23,34,35].includes(map)) {
            const first = map === 23 ? 32 : map === 34 ? 5 : 25;
            const last = map === 23 ? 33 : map === 34 ? 7 : 35;
            for (let id = first; id <= last; id++) {
                if (!$gameMap.event(id) && $dataMap.events[id]) $gameMap._events[id] = new Game_Event(map,id);
            }
            if (map === 35) {
                $gameMap._tilesetId = $dataMap.tilesetId;
                const boss = $gameMap.event(24);
                if (boss && boss._pageIndex === 0 && !boss.characterName()) boss.setupPage();
            }
        }
        createForestSprites.call(this);
    };
    core.bosses = { joinCorazon, names, maps, progress, unlocked, update, damage, defeated, draw };
})();
