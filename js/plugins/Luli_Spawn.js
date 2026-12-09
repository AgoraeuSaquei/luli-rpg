/*:
 * @target MZ
 * @plugindesc v0.9.1 - Respawn persistente de inimigos ABS.
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_Core
 * @param minDistance
 * @text Distância mínima de nascimento (tiles)
 * @type number
 * @min 1
 * @default 3
 * @command clearMap
 * @text Liberar temporizadores deste mapa
 * @help Carregue antes de Luli_ABS. Tags na página do evento:
 * <ABS Respawn: 30> segundos de jogo ativo, <ABS SpawnRadius: 2> tiles.
 * Cada evento representa um inimigo. O tempo e as derrotas temporárias
 * persistem ao salvar. Sem Respawn, aplica-se a regra ABS Switch.
 * Não use interruptor local de morte nos eventos de respawn temporizado.
 */
(() => {
  'use strict';
  const core=window.LuliEngine;if(!core)throw new Error('Luli_Spawn requer Luli_Core.');
  const min=Math.max(1,Number(PluginManager.parameters('Luli_Spawn').minDistance)||3);
  const key=(map,id)=>map+':'+id;
  const all=()=>core.data().spawns;
  const distance=(x,y,a)=>Math.abs($gameMap.deltaX(x,a.x))+Math.abs($gameMap.deltaY(y,a.y));
  function candidates(ev,rad){
    const origin=ev.event(),q=[{x:origin.x,y:origin.y,d:0}],seen=new Set([origin.x+','+origin.y]);
    for(let i=0;i<q.length;i++){const a=q[i];if(a.d>=rad)continue;for(const d of [2,4,6,8]){const x=$gameMap.roundXWithDirection(a.x,d),y=$gameMap.roundYWithDirection(a.y,d),k=x+','+y;if(seen.has(k)||!$gameMap.isValid(x,y)||!$gameMap.isPassable(a.x,a.y,d)||!$gameMap.isPassable(x,y,10-d))continue;seen.add(k);q.push({x,y,d:a.d+1});}}
    return q.filter(a=>$gameMap.isValid(a.x,a.y)&&[2,4,6,8].some(d=>{const x=$gameMap.roundXWithDirection(a.x,d),y=$gameMap.roundYWithDirection(a.y,d);return $gameMap.isValid(x,y)&&$gameMap.isPassable(a.x,a.y,d)&&$gameMap.isPassable(x,y,10-d);})&&distance(a.x,a.y,$gamePlayer)>=min&&!$gamePlayer.followers().visibleFollowers().some(f=>f.pos(a.x,a.y))&&!$gameMap.eventsXy(a.x,a.y).some(e=>e!==ev&&!e._erased&&e.isNormalPriority()));
  }
  const api={
    schedule(map,id,seconds,radius,page){all()[key(map,id)]={map,id,due:core.data().clock+Math.ceil(seconds*60),radius:Math.min(20,Math.max(0,radius)),page};},
    pending(map,id){return !!all()[key(map,id)];},
    clear(map,id){delete all()[key(map,id)];},
    update(){const map=$gameMap.mapId(),now=core.data().clock;for(const [k,r] of Object.entries(all())){if(r.map!==map)continue;const ev=$gameMap.event(r.id);if(!ev){delete all()[k];continue;}
      if(ev.findProperPageIndex()!==r.page){delete all()[k];if(ev._erased){ev._erased=false;ev.refresh();}continue;}
      if(!ev._erased)ev.erase();
      if(now<r.due)continue;
      const spots=candidates(ev,r.radius);if(!spots.length)continue;
      const a=spots[Math.floor(Math.random()*spots.length)];ev._erased=false;ev.refresh();ev.locate(a.x,a.y);delete all()[k];core.emit('enemyRespawned',{mapId:map,eventId:r.id});
    }},
    clearMap(){for(const r of Object.values(all()))if(r.map===$gameMap.mapId())r.due=0;}
  };
  core.spawn=api;
  PluginManager.registerCommand('Luli_Spawn','clearMap',()=>api.clearMap());
})();
