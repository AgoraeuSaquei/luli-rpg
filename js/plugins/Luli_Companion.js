/*:
 * @target MZ
 * @plugindesc v0.6.0 - Tóto: vínculo, brincadeiras, petiscos, faro e tesouros.
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_ABS
 * @orderAfter Luli_World
 * @param actorId
 * @text Ator companheiro
 * @type actor
 * @default 2
 * @param snackId
 * @text Item petisco
 * @type item
 * @default 35
 * @param toyId
 * @text Item brinquedo reutilizável
 * @type item
 * @default 36
 * @param collarId
 * @text Item coleira
 * @type item
 * @default 38
 * @param sniffRange
 * @text Alcance do faro (tiles)
 * @type number
 * @min 1
 * @max 30
 * @default 8
 * @command open
 * @text Abrir menu do Tóto
 * @command fieldSniff
 * @text Usar faro no mapa
 * @command treasure
 * @text Resgatar tesouro farejado
 * @arg itemId
 * @text Item de recompensa (0 = nenhum)
 * @type item
 * @default 37
 * @arg quantity
 * @text Quantidade
 * @type number
 * @min 1
 * @default 1
 * @arg gold
 * @text Ouro
 * @type number
 * @min 0
 * @default 80
 * @help Interaja com Tóto na casa. Vínculo permanente, sem fome ou perda por ausência.
 * Para tesouros: nota do evento <Luli Scent>, página 1 vazia/invisível,
 * página 2 com interruptor B, imagem e comando Resgatar tesouro farejado,
 * página 3 vazia com interruptor A. Reserve A e B apenas para este evento.
 * Faro revela o tesouro mais próximo no alcance; resgate por interação.
 * Carinho 30 s, brincadeira 60 s, petisco 20 s de jogo ativo.
 */
(function(){
 'use strict';
 var core=window.LuliEngine,NAME='Luli_Companion';if(!core)throw new Error(NAME+' requer Luli_Core.');
 var p=PluginManager.parameters(NAME),actorId=Number(p.actorId)||2,snackId=Number(p.snackId)||35,toyId=Number(p.toyId)||36,collarId=Number(p.collarId)||38,range=Math.max(1,Math.min(30,Number(p.sniffRange)||8));
 var thresholds=[0,20,50,90,140,200,270,350,440,540];
 function data(){var d=core.data();if(!d.companion)d.companion={};var c=d.companion;c.points=Math.max(0,Math.min(540,Math.floor(Number(c.points)||0)));c.cooldowns=c.cooldowns||{};c.steps=Math.max(0,Math.floor(Number(c.steps)||0));c.treasures=c.treasures||{};return c;}
 function level(){var pts=data().points;return thresholds.filter(function(n){return pts>=n;}).length;}
 function present(){return $gameParty.allMembers().some(function(a){return a.actorId()===actorId;})&&$gamePlayer.followers().visibleFollowers().some(function(f){return f.actor()&&f.actor().actorId()===actorId;});}
 function atHome(){return !!core.housing?.ownsCurrentHome()&&data().atHome===true;}
 function syncHome(){
  var event=core.housing?.ownsCurrentHome()&&$gameMap.events().find(function(e){return e.event().note==='<Luli Home Companion>';});
  var c=data(),here=!!event;
  var members=$gameParty.allMembers();
  var leader=members.findIndex(function(a){return a.actorId()===1;});
  if(leader>0)$gameParty.swapOrder(0,leader);
  if(here&&members.some(function(a){return a.actorId()===actorId;})){
   c.atHome=true;
   $gameParty.removeActor(actorId);
  }else if(!here&&c.atHome){
   $gameParty.addActor(actorId);
   c.atHome=false;
  }
  if(event){
   var key=[$gameMap.mapId(),event.eventId(),'A'];
   if($gameSelfSwitches.value(key)!==atHome()){
    $gameSelfSwitches.setValue(key,atHome());
    event.refresh();
   }
  }
 }
 const checkupLimit=thresholds[3]-1;
 function checkupPending(){const c=data();return !c.frutaliaCheckup&&c.points>=checkupLimit;}
 function checkup(){
  if($gameMap.mapId()!==13||!present())return 'Traga o Tóto para a consulta.';
  if(data().frutaliaCheckup)return 'O check-up do Tóto já está em dia.';
  if(!checkupPending())return 'Quando o vínculo estiver perto do nível 4, volte para o check-up.';
  data().frutaliaCheckup=true;
  return 'Prontinho! O Tóto está bem. O vínculo já pode voltar a subir.';
 }
 function award(n,reason){var c=data(),before=c.points,old=level();c.points=Math.min(c.frutaliaCheckup?540:Math.max(before,checkupLimit),c.points+Math.max(0,Math.floor(Number(n)||0)));if(c.points>before)core.emit('bondGained',{points:c.points-before,level:level(),reason:reason});return {gain:c.points-before,level:level(),levelUp:level()>old};}
 function remaining(k){return Math.max(0,Math.ceil(((data().cooldowns[k]||0)-core.data().clock)/60));}
 function cooldown(k,sec){data().cooldowns[k]=core.data().clock+sec*60;}
 function fail(reason){return {ok:false,reason:reason};}
 function interact(k){if(!present()&&!atHome())return fail('Tóto precisa estar com Luli.');if(['pet','play','snack'].indexOf(k)<0)return fail('Interação inválida.');if(remaining(k))return fail('Disponível em '+remaining(k)+' s de jogo ativo.');if(checkupPending())return fail('Check-up pendente. Leve o Tóto ao Pet Shop de Frutália.');if(data().points>=540)return {ok:true,reason:'Vínculo máximo! Tóto está feliz.',gain:0};
  var n=3,sec=30,label='Carinho';if(k==='play'){n=5;sec=60;label='Brincadeira';if($dataItems[toyId]&&$gameParty.hasItem($dataItems[toyId]))n=8;}
  if(k==='snack'){var item=$dataItems[snackId];if(!item||!$gameParty.hasItem(item))return fail('Compre um petisco no Pet Shop.');$gameParty.loseItem(item,1,false);n=8;sec=20;label='Petisco';}
  cooldown(k,sec);var r=award(n,k);return {ok:true,gain:r.gain,reason:label+'! +'+r.gain+' vínculo'+(r.levelUp?' · Nível '+r.level+'!':'.')};}
 function scent(ev){return ev&&!ev._erased&&/<Luli Scent>/i.test(String(ev.event().note||''));}
 function distance(ev){return Math.abs($gameMap.deltaX(ev.x,$gamePlayer.x))+Math.abs($gameMap.deltaY(ev.y,$gamePlayer.y));}
 function sniff(){if(!present())return fail('Tóto precisa estar acompanhando Luli.');if(level()<2)return fail('Faro desbloqueia no vínculo 2.');var map=$gameMap.mapId(),list=$gameMap.events().filter(function(e){return scent(e)&&!$gameSelfSwitches.value([map,e.eventId(),'A'])&&!$gameSelfSwitches.value([map,e.eventId(),'B'])&&!data().treasures[map+':'+e.eventId()]&&distance(e)<=range;}).sort(function(a,b){return distance(a)-distance(b)||a.eventId()-b.eventId();});
  if(!list.length)return fail('Nenhum tesouro novo ao alcance. Explore mais um pouco.');var e=list[0];$gameSelfSwitches.setValue([map,e.eventId(),'B'],true);var dx=$gameMap.deltaX(e.x,$gamePlayer.x),dy=$gameMap.deltaY(e.y,$gamePlayer.y),dir=[dy<0?'norte':dy>0?'sul':'',dx<0?'oeste':dx>0?'leste':''].filter(Boolean).join(' / ');return {ok:true,eventId:e.eventId(),reason:'Tóto encontrou algo '+(dir?'ao '+dir:'aqui')+'! '+distance(e)+' tiles.'};}
 function treasure(id,args){var map=$gameMap.mapId(),ev=$gameMap.event(id),key=map+':'+id,c=data();if(!present())return fail('Tóto precisa estar presente.');if(!scent(ev)||!$gameSelfSwitches.value([map,id,'B']))return fail('Use o faro de Tóto primeiro.');if(c.treasures[key]||$gameSelfSwitches.value([map,id,'A']))return fail('Tesouro já resgatado.');if(distance(ev)>1)return fail('Aproxime-se do tesouro.');var itemId=Number(args.itemId)||0,item=$dataItems[itemId],qty=Math.floor(Number(args.quantity)||1),gold=Math.floor(Number(args.gold)||0);if(qty<1||qty>99||gold<0||gold>999999||itemId&&!item)return fail('Recompensa inválida.');if(item&&$gameParty.numItems(item)+qty>$gameParty.maxItems(item)||$gameParty.gold()+gold>$gameParty.maxGold())return fail('Inventário ou dinheiro no limite.');c.treasures[key]=true;$gameSelfSwitches.setValue([map,id,'A'],true);if(item)$gameParty.gainItem(item,qty);$gameParty.gainGold(gold);award(10,'treasure');core.emit('companionTreasure',{mapId:map,eventId:id,itemId:itemId,quantity:qty,gold:gold});return {ok:true,reason:'Tesouro de Tóto! '+(item?qty+' × '+item.name+' · ':'')+gold+' G.'};}
 function collar(){return !!(data().collar&&$dataItems[collarId]&&$gameParty.hasItem($dataItems[collarId]));}
 function toggleCollar(){if(!present()&&!atHome())return fail('Tóto precisa estar com Luli.');if(!$dataItems[collarId]||!$gameParty.hasItem($dataItems[collarId]))return fail('Compre a coleira no Pet Shop.');data().collar=!collar();return {ok:true,reason:collar()?'Coleira colocada! +5% de mordida.':'Coleira retirada.'};}
 function bonus(){return (level()>=5?1.2:level()>=3?1.1:1)+(collar()?0.05:0);}
 function bark(){if(!present()||level()<4||remaining('bark'))return 0;cooldown('bark',15);return 90;}
 core.companion={checkup,data:data,level:level,present:present,atHome:atHome,interact:interact,remaining:remaining,sniff:sniff,treasure:treasure,bonus:bonus,bark:bark,collar:collar,toggleCollar:toggleCollar,award:award,status:function(){return {level:level(),points:data().points,next:thresholds[level()-0]||540,treasures:Object.keys(data().treasures).length};}};
 ['enemyDefeated','resourceCollected','questCompleted','regionDiscovered'].forEach(function(type){core.on(type,function(){if(present())award(type==='questCompleted'?4:type==='regionDiscovered'?5:1,type);});});
 var steps=Game_Party.prototype.increaseSteps;Game_Party.prototype.increaseSteps=function(){steps.call(this);if(present()){var c=data();c.steps++;if(c.steps>=25){c.steps=0;award(1,'walk');}}};
 function open(){SceneManager.push(Scene_LuliCompanion);}
 PluginManager.registerCommand(NAME,'open',open);
 PluginManager.registerCommand(NAME,'fieldSniff',function(){var r=sniff();$gameMessage.add(r.reason);this.setWaitMode('message');});
 PluginManager.registerCommand(NAME,'treasure',function(args){var r=treasure(this.eventId(),args);$gameMessage.add(r.reason);this.setWaitMode('message');});
 if(typeof Scene_Map.prototype.onMapLoaded==='function'){
  var load=Scene_Map.prototype.onMapLoaded;
  Scene_Map.prototype.onMapLoaded=function(){load.call(this);syncHome();};
 }
 if(typeof Window_Command==='undefined'||typeof Scene_MenuBase==='undefined')return;
 class Window_LuliCompanion extends Window_Command{
  resetFontSettings(){super.resetFontSettings();if(this.contents)this.contents.fontSize=20;}
  makeCommandList(){var available=present()||atHome();this.addCommand('Fazer carinho','pet',available);this.addCommand('Brincar','play',available);this.addCommand('Dar petisco','snack',available);if(!atHome())this.addCommand('Usar faro','sniff',available);this.addCommand('Colocar / retirar coleira','collar',available);this.addCommand('Voltar','cancel');}
 }
 class Window_LuliCompanionInfo extends Window_Base{
  showStatus(message){this.contents.clear();this.resetFontSettings();this.contents.fontSize=20;var w=this.innerWidth,y=0,self=this,s=core.companion.status();function line(t){if(y+self.lineHeight()>self.innerHeight)return;self.drawText(t,0,y,w);y+=self.lineHeight();}function wrap(t){var b='';String(t).split(/\s+/).forEach(function(word){var n=b?b+' '+word:word;if(b&&self.textWidth(n)>w){line(b);b=word;}else b=n;});if(b)line(b);}
   line('Tóto · Vínculo '+s.level+'/10');if(checkupPending())line('Check-up pendente · Pet Shop');else line(s.points+' / '+s.next+' pontos');line('Tesouros encontrados: '+s.treasures);line('Petiscos: '+($dataItems[snackId]?$gameParty.numItems($dataItems[snackId]):0));line('Brinquedo: '+($dataItems[toyId]&&$gameParty.hasItem($dataItems[toyId])?'Sim':'Não'));line('Coleira: '+(collar()?'Equipada':'Não equipada'));line('Faro: '+(s.level>=2?'Disponível':'Vínculo 2'));line('Mordida: '+Math.round((bonus()-1)*100)+'% bônus');line('Latido: '+(s.level>=4?'Automático':'Vínculo 4'));wrap('Carinho, petiscos e aventuras fortalecem o vínculo.');if(message)wrap(message);}
 }
 class Scene_LuliCompanion extends Scene_MenuBase{
  create(){super.create();var w=Graphics.boxWidth,y=this.mainAreaTop(),h=this.mainAreaHeight(),lw=Math.floor(w*.40);this._list=new Window_LuliCompanion(new Rectangle(0,y,lw,h));this._info=new Window_LuliCompanionInfo(new Rectangle(lw,y,w-lw,h));this.addWindow(this._info);this.addWindow(this._list);this._info.showStatus('');var self=this;['pet','play','snack','sniff','collar'].forEach(function(k){self._list.setHandler(k,function(){var r=k==='sniff'?sniff():k==='collar'?toggleCollar():interact(k);if(!r.ok)SoundManager.playBuzzer();self._info.showStatus(r.reason);self._list.activate();});});this._list.setHandler('cancel',this.popScene.bind(this));}
 }
 Window_MenuCommand.prototype.addFormationCommand=function(){};
})();
