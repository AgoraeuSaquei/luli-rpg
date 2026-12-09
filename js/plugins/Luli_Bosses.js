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
            const tag = (data.note || "").match(/<Luli Boss: (captain|sun|mine|roots|root)>/);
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
    core.bosses = { names, maps, progress, unlocked, update, damage, defeated, draw };
})();
