/*:
 * @target MZ
 * @plugindesc v0.3.0 - Núcleo, persistência e recompensas da Luli Engine.
 * @author Luli Engine
 * @param safeMap
 * @text Mapa de retorno seguro
 * @type number
 * @min 1
 * @default 6
 * @param safeX
 * @text Coordenada X segura
 * @type number
 * @min 0
 * @default 10
 * @param safeY
 * @text Coordenada Y segura
 * @type number
 * @min 0
 * @default 7
 * @command setSafe
 * @text Registrar local seguro atual
 * @help Carregue antes dos demais módulos Luli. O local seguro pode ser
 * registrado por comando de evento. Configure coordenadas caminháveis.
 * Dados persistentes ficam em $gameSystem._luliEngine. Não edite diretamente.
 */
(() => {
  'use strict';
  const p=PluginManager.parameters('Luli_Core');
  const initialSafe=()=>({map:Math.max(1,Number(p.safeMap)||6),x:Number(p.safeX == null ? 10 : p.safeX),y:Number(p.safeY == null ? 7 : p.safeY)});
  const listeners=new Map();
  function data(){
    if(!$gameSystem)throw new Error('Luli_Core: sistema não inicializado.');
    let d=$gameSystem._luliEngine;
    if(!d||typeof d!=='object')d=$gameSystem._luliEngine={};
    if(Number(d.version)>1)throw new Error('Luli_Core: salvamento de versão mais recente.');
    d.version=1;
    if(!Number.isFinite(d.clock))d.clock=0;
    d.spawns = d.spawns || {}; d.stats = d.stats || {}; d.stats.kills = d.stats.kills || {}; d.stats.totalKills = d.stats.totalKills || 0;
    d.safe = d.safe || initialSafe();
    return d;
  }
  function emit(type,payload){for(const cb of listeners.get(type)||[]){try{cb(payload);}catch(e){console.error('Luli Core / '+type,e);}}}
  function on(type,cb){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(cb);return ()=>{const set=listeners.get(type);return set == null ? undefined : set.delete(cb);};}
  function award(enemy,context){
    const exp=enemy.exp(), gold=enemy.gold(), drops=enemy.makeDropItems().filter(Boolean);
    $gameParty.gainGold(gold);for(const item of drops)$gameParty.gainItem(item,1);
    for(const member of $gameParty.allMembers())member.changeExp(member.currentExp()+Math.round(exp*member.finalExpRate()),false);
    const d=data(),id=String(context.enemyId);d.stats.kills[id]=(d.stats.kills[id]||0)+1;d.stats.totalKills++;
    const result={...context,exp,gold,drops:drops.map(i=>({id:i.id,name:i.name}))};emit('enemyDefeated',result);return result;
  }
  function recover(){
    const d=data();let s=d.safe;
    if(!$dataMapInfos[s.map]||!Number.isInteger(s.x)||!Number.isInteger(s.y)||s.x<0||s.y<0){s={map:$dataSystem.startMapId,x:$dataSystem.startX,y:$dataSystem.startY};}
    const penaltyPercent=window.LuliEngine.housing?.owned('casa')?15:30;
    const lostGold=Math.floor($gameParty.gold()*penaltyPercent/100);
    $gameParty.loseGold(lostGold);
    for(const a of $gameParty.allMembers())a.recoverAll();
    $gameTemp.clearDestination();$gamePlayer.reserveTransfer(s.map,s.x,s.y,2,0);emit('playerDefeated',{...s,lostGold});
    if(lostGold>0)$gameMessage.add('Luli voltou a um lugar seguro e perdeu '+lostGold+' G da bolsa.');
  }
  const init=Game_System.prototype.initialize;
  Game_System.prototype.initialize=function(){init.call(this);this._luliEngine={version:1,clock:0,spawns:{},stats:{kills:{},totalKills:0},safe:initialSafe()};};
  const extract=DataManager.extractSaveContents;
  DataManager.extractSaveContents=function(contents){extract.call(this,contents);data();};
  window.LuliEngine={version:'0.3.0',data,on,emit,award,recover,tick(){data().clock++;},setSafe(){data().safe={map:$gameMap.mapId(),x:$gamePlayer.x,y:$gamePlayer.y};}};
  const updateMap=Scene_Map.prototype.update;
  Scene_Map.prototype.update=function(){updateMap.call(this);if(this.isActive()&&!SceneManager.isSceneChanging()&&!$gameMap.isEventRunning()&&!$gameMessage.isBusy()&&!$gamePlayer.isTransferring()&&!$gameParty.inBattle())window.LuliEngine.tick();};
  PluginManager.registerCommand('Luli_Core','setSafe',()=>window.LuliEngine.setSafe());
})();
