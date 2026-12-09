/*:
 * @target MZ
 * @plugindesc v0.3.0 - Coleta de recursos, tesouros e descobertas persistentes.
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_Core
 * @orderAfter Luli_ABS
 * @command harvest
 * @text Coletar recurso
 * @arg itemId
 * @text Item do banco de dados
 * @type item
 * @default 31
 * @arg min
 * @text Quantidade mínima
 * @type number
 * @min 1
 * @default 1
 * @arg max
 * @text Quantidade máxima
 * @type number
 * @min 1
 * @default 3
 * @arg seconds
 * @text Reaparecer após (segundos; 0 = único)
 * @type number
 * @min 0
 * @default 30
 * @arg exp
 * @text Experiência por coleta
 * @type number
 * @min 0
 * @default 0
 * @command resetMap
 * @text Liberar coletas temporárias deste mapa
 * @help Crie evento fixo, botão de ação, com comando Coletar recurso.
 * Página 2 vazia: condição interruptor local A ligado, abaixo dos personagens.
 * O interruptor A é reservado ao estado da coleta. Não o use para outros fins.
 * Respawn usa tempo de jogo ativo no mapa, inclusive em outros mapas.
 * 0 = recurso único. A coleta não consome o recurso se o inventário estiver cheio.
 * Nota opcional do mapa: <Luli Region: Nome da região> para registrar descoberta.
 */
(function(){
 'use strict';
 var core=window.LuliEngine, NAME='Luli_World';
 if(!core)throw new Error('Luli_World requer Luli_Core.');
 function data(){var d=core.data();if(!d.world)d.world={};var w=d.world;w.nodes=w.nodes||{};w.collected=w.collected||{};w.regions=w.regions||{};return w;}
 function int(v,d,min,max){var n=Number(v);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.floor(n))):d;}
 function key(map,id){return map+':'+id;}
 function say(interpreter,msg){if($gameMessage&&typeof $gameMessage.add==='function'){$gameMessage.add(msg);if(interpreter&&interpreter.setWaitMode)interpreter.setWaitMode('message');}}
 function canLeaveFirstTrail(){
  return $gameSelfSwitches.value([4,10,'A']) ||           // Joanna encerrou a conversa.
    $gameSelfSwitches.value([19,8,'A']) ||                // A cena de adoção do Tóto já terminou.
    $gameSelfSwitches.value([6,23,'A']) || !!data().regions[6]; // Frutália já foi visitada.
 }
 function remainingTrailPumpkins(){
  return [2,3].filter(function(id){return !$gameSelfSwitches.value([19,id,'A']);}).length;
 }
 function trailPumpkinMessage(remaining){
  return remaining===1?'Ainda falta derrotar uma abóbora na trilha.':'Derrote as duas abóboras da trilha primeiro.';
 }
 var setupEvent=Game_Interpreter.prototype.setup;
 Game_Interpreter.prototype.setup=function(list,eventId){
  if($gameMap.mapId()===19&&eventId===8&&!$gameSelfSwitches.value([19,8,'A'])){
   var event=$gameMap.event(eventId);
   var remaining=remainingTrailPumpkins();
   if(event&&event.list()===list&&remaining){
    list=[
     {code:101,indent:0,parameters:['',0,0,2,'']},
     {code:401,indent:0,parameters:[trailPumpkinMessage(remaining)]},
     {code:0,indent:0,parameters:[]}
    ];
   }
  }
  setupEvent.call(this,list,eventId);
 };
 var transfer=Game_Interpreter.prototype.command201;
 Game_Interpreter.prototype.command201=function(params){
  var map=$gameMap.mapId();
  if((map===4||map===19)&&!$gameParty.inBattle()&&!$gameMessage.isBusy()){
   var destination=Number(params[0]===0?params[1]:$gameVariables.value(params[1]));
   if(map===4&&[6,18,19].includes(destination)&&!canLeaveFirstTrail()){
    say(this,'Antes de seguir para Frutália, fale com Joanna na trilha.');
    return true;
   }
   if(map===19&&destination===6){
    var remaining=remainingTrailPumpkins();
    if(remaining){
     say(this,trailPumpkinMessage(remaining));
     return true;
    }
   }
  }
  return transfer.call(this,params);
 };
 function harvest(id,args){
  var map=$gameMap.mapId(),ev=$gameMap.event(id),w=data(),k=key(map,id),sw=[map,id,'A'];
  if(!ev||ev._erased)return {ok:false,reason:'Evento inválido.'};
  if(w.nodes[k]||$gameSelfSwitches.value(sw))return {ok:false,reason:'Recurso já coletado.'};
  var pages=ev.event().pages;var blank=pages[1];
  if(!blank||!blank.conditions.selfSwitchValid||blank.conditions.selfSwitchCh!=='A')return {ok:false,reason:'Configure a página 2 com interruptor local A.'};
  var item=$dataItems[int(args.itemId,0,0,999999)];if(!item||!item.name)return {ok:false,reason:'Item inválido.'};
  var min=int(args.min,1,1,99),max=int(args.max,min,min,99),sec=int(args.seconds,30,0,86400),exp=int(args.exp,0,0,99999);
  var count=Math.min(min+Math.randomInt(max-min+1),$gameParty.maxItems(item)-$gameParty.numItems(item));
  if(count<=0)return {ok:false,reason:'Inventário cheio para '+item.name+'.'};
  var record={map:map,id:id,due:sec?core.data().clock+sec*60:null};
  w.nodes[k]=record;$gameSelfSwitches.setValue(sw,true);$gameParty.gainItem(item,count);
  w.collected[item.id]=(w.collected[item.id]||0)+count;
  if(exp)for(var a of $gameParty.allMembers())a.changeExp(a.currentExp()+Math.round(exp*a.finalExpRate()),false);
  var result={ok:true,mapId:map,eventId:id,itemId:item.id,name:item.name,count:count,exp:exp};core.emit('resourceCollected',result);return result;
 }
 function update(){var w=data(),map=$gameMap.mapId(),now=core.data().clock;
  for(var k of Object.keys(w.nodes)){var r=w.nodes[k];if(r.map!==map)continue;
   if(!$gameMap.event(r.id)){delete w.nodes[k];continue;}
   if(r.due!==null&&now>=r.due){delete w.nodes[k];$gameSelfSwitches.setValue([map,r.id,'A'],false);core.emit('resourceRespawned',{mapId:map,eventId:r.id});}
   else if(!$gameSelfSwitches.value([map,r.id,'A']))$gameSelfSwitches.setValue([map,r.id,'A'],true);
  }
  var m=String($dataMap.note||'').match(/<Luli Region:\s*([^>]+)>/i);
  if(m&&!w.regions[map]){w.regions[map]={name:m[1].trim(),clock:now};core.emit('regionDiscovered',{mapId:map,name:m[1].trim()});}
 }
 function resetMap(){var w=data(),map=$gameMap.mapId();for(var k of Object.keys(w.nodes)){var r=w.nodes[k];if(r.map===map&&r.due!==null)r.due=0;}update();}
 core.world={data:data,harvest:harvest,update:update,resetMap:resetMap};
 PluginManager.registerCommand(NAME,'harvest',function(args){var r=harvest(this.eventId(),args);say(this,r.ok?'Coletou '+r.count+' × '+r.name+'!'+(r.exp?'  +'+r.exp+' EXP':''):r.reason);});
 PluginManager.registerCommand(NAME,'resetMap',resetMap);
 var u=Scene_Map.prototype.update;Scene_Map.prototype.update=function(){u.call(this);if(this.isActive()&&!SceneManager.isSceneChanging()&&!$gamePlayer.isTransferring())update();};
})();
