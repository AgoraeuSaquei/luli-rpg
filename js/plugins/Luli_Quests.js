/*:
 * @target MZ
 * @plugindesc v0.5.0 - Diário, missões, contratos e reputação.
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_Core
 * @orderAfter Luli_World
 * @param quests
 * @text Catálogo de missões
 * @type struct<LuliQuest>[]
 * @default []
 * @command board
 * @text Abrir mural / NPC de missões
 * @arg group
 * @text Grupo de missões (vazio = todas)
 * @type string
 * @default guilda
 * @command journal
 * @text Abrir diário
 * @command interact
 * @text Registrar objetivo de interação
 * @arg key
 * @text Código da interação
 * @type string
 * @default conversa
 * @help Configure o catálogo nos parâmetros do plugin. Cada missão tem ID
 * estável e um objetivo. Grupos vinculam NPCs ao catálogo. Não reutilize IDs.
 * Derrotas e coletas contam após aceitar; entregas usam o inventário atual.
 * Descobertas já registradas contam. Interações contam pelo comando acima.
 * Aceite e resgate no NPC/mural do grupo. Diário apenas acompanha.
 * Repetição usa segundos de jogo ativo; nunca depende do relógio real.
 * Reputação é global e persistente. Não altere IDs/tipos de missões em saves
 * ativos; alterações de catálogo devem ser testadas com partida nova.
 */
/*~struct~LuliQuest:
 * @param id
 * @text ID único
 * @type string
 * @param title
 * @text Título
 * @type string
 * @param description
 * @text Descrição
 * @type string
 * @param group
 * @text Grupo (NPC / mural)
 * @type string
 * @default guilda
 * @param type
 * @text Tipo de objetivo
 * @type select
 * @option Derrotar inimigos
 * @value kill
 * @option Coletar recurso após aceitar
 * @value collect
 * @option Entregar itens do inventário
 * @value deliver
 * @option Descobrir mapa
 * @value discover
 * @option Interagir com evento
 * @value interact
 * @default kill
 * @param enemyId
 * @text Inimigo (derrotas)
 * @type enemy
 * @default 7
 * @param itemId
 * @text Item (coleta / entrega)
 * @type item
 * @default 31
 * @param mapId
 * @text Mapa de caça/coleta/interação (0 = qualquer) ou descoberta
 * @type number
 * @min 0
 * @default 0
 * @param key
 * @text Código (interação)
 * @type string
 * @param quantity
 * @text Quantidade necessária
 * @type number
 * @min 1
 * @default 1
 * @param gold
 * @text Recompensa em ouro
 * @type number
 * @min 0
 * @default 80
 * @param exp
 * @text Experiência do grupo
 * @type number
 * @min 0
 * @default 40
 * @param reputation
 * @text Reputação recebida
 * @type number
 * @min 0
 * @default 5
 * @param rewardItem
 * @text Item de recompensa (0 = nenhum)
 * @type item
 * @default 0
 * @param rewardQty
 * @text Quantidade de recompensa
 * @type number
 * @min 1
 * @default 1
 * @param requiredRep
 * @text Reputação necessária
 * @type number
 * @min 0
 * @default 0
 * @param repeatable
 * @text Repetível
 * @type boolean
 * @default false
 * @param cooldown
 * @text Intervalo após resgate (segundos ativos)
 * @type number
 * @min 0
 * @default 0
 */
(function(){
 'use strict';
 var NAME='Luli_Quests',core=window.LuliEngine;
 if(!core)throw new Error(NAME+' requer Luli_Core.');
 var p=PluginManager.parameters(NAME), catalog=Object.create(null), ids=[];
 function number(v,d,min,max){var n=Number(v);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.floor(n))):d;}
 function str(v){return String(v==null?'':v).trim();}
 function parse(raw){try{return JSON.parse(raw);}catch(e){console.error(NAME+': catálogo inválido',e);return [];}}
 var rows=parse(p.quests||'[]');
 if(Array.isArray(rows))rows.forEach(function(raw){var q=typeof raw==='string'?parse(raw):raw;if(!q)return;
  var id=str(q.id),type=str(q.type);if(!/^[A-Za-z0-9_-]{1,60}$/.test(id)||catalog[id]||['constructor','prototype','__proto__','toString','hasOwnProperty','valueOf'].indexOf(id)>=0||!str(q.title)||['kill','collect','deliver','discover','interact'].indexOf(type)<0){console.warn(NAME+': missão inválida/duplicada',id);return;}
  catalog[id]={id:id,title:str(q.title),description:str(q.description),group:str(q.group)||'guilda',type:type,enemyId:number(q.enemyId,0,0,999999),itemId:number(q.itemId,0,0,999999),mapId:number(q.mapId,0,0,999999),key:str(q.key),quantity:type==='discover'?1:number(q.quantity,1,1,9999),gold:number(q.gold,0,0,99999999),exp:number(q.exp,0,0,999999),reputation:number(q.reputation,0,0,999999),rewardItem:number(q.rewardItem,0,0,999999),rewardQty:number(q.rewardQty,1,1,99),requiredRep:number(q.requiredRep,0,0,999999),repeatable:String(q.repeatable)==='true',cooldown:number(q.cooldown,0,0,86400)};ids.push(id);
 });
 var residents=['boas_vindas','confeiteira','placa','reliquia'], referral='recomendacao_guilda';
 catalog[referral]={id:referral,title:'A recomendação do guia',
  description:'Você cumpriu os pedidos dos moradores. O guia escreveu uma recomendação. Apresente-se à atendente da Guilda em Frutália.',
  group:'moradores',type:'interact',mapId:9,key:'recepcao_guilda',quantity:1,gold:0,exp:0,reputation:0,rewardItem:0,requiredRep:0,repeatable:false,cooldown:0};
 ids.push(referral);
 for(const [id,title,description,group,type,key,quantity,gold,rewardItem,mapId=0,repeatable=false,itemId=0] of [["encomenda_corazon","Uma encomenda pra alfaiate","Aceite no Mercado, fale com a alfaiate e volte para receber.","bicos_corazon","interact","encomenda_corazon",1,260,0,28,true],["cerejas_corazon","Cerejas para o Mercado","Entregue 10 cerejas. As que já estão na mochila contam.","bicos_corazon","deliver","",10,220,0,0,true,32],["lar_sofa","Um lugar pra sentar","Tenha um sofá instalado em uma casa de Corazon.","lar_corazon","home","sofa",1,0,54],["lar_armario","Um lugar pro seu ouro","Instale um armário em uma casa de Corazon.","lar_corazon","home","armario",1,0,54],["lar_toto","Um canto pro Totó","Instale uma caminha do Totó em uma casa de Corazon.","lar_corazon","home","cama_pet",1,0,54],["lar_aconchego","Deixar a casa com sua cara","Instale um tapete e um quadro de qualquer tamanho na mesma casa de Corazon.","lar_corazon","home","decor",2,0,54],["lar_descanso","A primeira noite em casa","Durma na cama de uma das suas casas de Corazon. Descansos anteriores em Corazon contam.","lar_corazon","home","rest",1,0,54]]){
  catalog[id]={id,title,description,group,type,key,quantity,gold,rewardItem,mapId,repeatable,itemId,rewardQty:1,exp:0,reputation:0,requiredRep:0,cooldown:repeatable?45:0};
  ids.push(id);
 }
 // Família de Corazon. O diário guarda também a etapa da escolta.
 const rescue='ze_corazon', inn='turistas_corazon', commission=260;
 for(const [id,title,description,gold] of [
  [rescue,'Onde está o Zé?','Encontre Zé em Corazon e leve-o até Caio e Laura.',1000],
  [inn,'Hóspedes a caminho','Indique a pousada à família e avise a pousadeira.',commission]
 ]){
  catalog[id]={id,title,description,gold,group:'familia_corazon',type:'interact',key:id,quantity:2,
   exp:0,reputation:0,requiredRep:0,rewardItem:0,repeatable:false,cooldown:0};
  ids.push(id);
 }
 // O Mistério da Meia-Noite — o próprio save guarda a vigília e as baixas.
 const mystery='misterio_meia_noite';
 catalog[mystery]={id:mystery,title:'O Mistério da Meia-Noite',description:'Investigue a Pousada Corazon com Totó. Prêmio de 500 G e uma diária grátis.',
  group:'vigilia',type:'interact',key:mystery,quantity:2,gold:0,exp:0,reputation:0,requiredRep:0,rewardItem:0,repeatable:false,cooldown:0};
 ids.push(mystery);
 const nightFlag=(id,ch,value)=>$gameSelfSwitches.setValue([24,id,ch],value);
 const nightActive=()=>!!record(mystery)?.night;
 const sleepers=[[3,6,10],[4,15,4],[6,6,16],[7,15,16],[8,15,10]];
 function placeGuests(positions){
  for(const [id,x,y,d] of positions){
   const e=$gameMap.event(id);
   e.locate(x,y);
   e.setDirection(d||2);
   e._innSleeping=!d;
  }
 }
 function wakeGuests(){
  placeGuests([[3,8,12,2],[4,10,23,2],[6,6,26,2],[7,7,26,2],[8,8,26,2]]);
 }
 function restoreNight(r){
  r.night=false;
  $gameScreen.startTint(r.tone,1);
  $gameSystem._luliAbsEnabled=r.abs;
  $gameSystem._luliAbsPetEnabled=r.pet;
  if(r.bgm?.name)AudioManager.replayBgm(r.bgm);
  for(const id of [9,10])nightFlag(id,'B',false);
  nightFlag(11,'A',false);
 }
 core.midnight={
  payVigil(){
   const r=record(mystery);
   if(!r?.done||r.vigilPaid)return false;
   const bonus=250*2;
   $gameMessage.setSpeakerName('Pousadeira');
   $gameMessage.setFaceImage('People1',4);
   if($gameParty.gold()+bonus>$gameParty.maxGold()){
    $gameMessage.add('Guardei sua recompensa da vigília.');
    $gameMessage.add('Volte com espaço para 500 G.');
   }else{
    $gameParty.gainGold(bonus);
    r.vigilPaid=true;
    r.freeNight=true;
    $gameMessage.add('São 250 moedas por diabrete, Luli!');
    $gameMessage.add('Aqui estão as 500 moedas e uma');
    $gameMessage.add('diária grátis para usar quando quiser.');
   }
   return true;
  },
  hasNight(){return !!record(mystery)?.freeNight;},
  redeem(){
   if(!this.hasNight())return;
   record(mystery).freeNight=false;
   $gameParty.allMembers().forEach(a=>a.recoverAll());
   core.emit('overnightRest');
   core.setSafe();
  },
  available:()=>finished(inn)&&!finished(mystery)&&!nightActive(),
  ready:()=>core.companion.present(),
  retry:()=>record(mystery).count===1,
  begin(){
   if(!record(mystery)?.active)accept(mystery,'vigilia');
   const r=record(mystery);
   Object.assign(r,{night:true,tone:$gameScreen.tone().slice(),bgm:AudioManager.saveBgm(),
    abs:$gameSystem._luliAbsEnabled,pet:$gameSystem._luliAbsPetEnabled});
   $gameSystem._luliAbsEnabled=true;
   $gameSystem._luliAbsPetEnabled=true;
   AudioManager.stopBgm();
   $gameScreen.startTint([-76,-57,12,38],1);
   placeGuests(sleepers);
   $gamePlayer.locate(11,18);
   $gamePlayer.setDirection(8);
   $gameTemp.clearDestination();
   for(const id of [9,10]){
    const e=$gameMap.event(id);
    if($gameSelfSwitches.value([24,id,'A']))continue;
    e._erased=false;
    e.locate(id===9?10:12,id===9?14:15);
    nightFlag(id,'B',true);
    e.refresh();
   }
  },
  dawn(){
   const r=record(mystery);
   restoreNight(r);
   placeGuests([[3,9,26,6],[4,10,23,2],[6,10,25,6],[7,12,25,4],[8,11,24,2]]);
   $gamePlayer.locate(11,26);
   $gamePlayer.setDirection(8);
   $gameTemp.clearDestination();
   claim(mystery,'vigilia');
   core.emit('overnightRest',{vigil:true});
  },
  finish(){
   wakeGuests();
   $gameParty.allMembers().forEach(a=>a.recoverAll());
  }
 };
 core.on('enemyDefeated',p=>{
  if(p.mapId!==24||p.enemyId!==14||![9,10].includes(p.eventId)||!nightActive())return;
  const r=record(mystery);
  r.count=[9,10].filter(id=>$gameSelfSwitches.value([24,id,'A'])).length;
  if(r.count===2)nightFlag(11,'A',true);
 });
 core.on('playerDefeated',()=>{
  if(!nightActive())return;
  restoreNight(record(mystery));
  if($gameMap.mapId()===24)wakeGuests();
 });
 const startInnEvent=Game_Event.prototype.start;
 Game_Event.prototype.start=function(){
  if(this._mapId===24 && this._eventId<=8 && nightActive())return;
  startInnEvent.call(this);
 };
 if(typeof Sprite_Character!=='undefined'){
  const position=Sprite_Character.prototype.updatePosition;
  Sprite_Character.prototype.updatePosition=function(){
   position.call(this);
   if(this._character?._innSleeping){
    this.rotation=Math.PI/2;
    this.x-=$gameMap.tileWidth()/2;
    this.y-=$gameMap.tileHeight()/3;
    this._innTilt=true;
   }else if(this._innTilt){this.rotation=0;this._innTilt=false;}
  };
 }
 function familyStage(){
  const r=record(rescue), h=record(inn);
  return h?.done?6:h?.active?4+Number(h.count>0):r?.done?3:r?.active?1+Number(r.count>0):0;
 }
 function familyObjective(id){
  if(id===rescue)return familyStage()<2?'Encontre Zé':'Volte aos pais de Zé';
  return familyStage()<5?'Indique a pousada':'Avise a pousadeira';
 }
 function settle(id){
  const r=record(id);
  r.count=2;
  const result=claim(id,'familia_corazon');
  if(!result.ok)r.count=1;
  return result.ok;
 }
 function arrangeFamily(){
  const map=$gameMap.mapId();
  if(map!==23 && map!==24)return;
  const stage=familyStage();
  if(map===24){
   for(const id of [6,7,8]){
    const e=$gameMap.event(id);
    if(e)e.refresh();
   }
   return;
  }
  const child=$gameMap.event(28);
  if(stage===6){
   for(const id of [26,27,28])$gameMap.event(id)?.erase();
  }else if(child && stage===2){
   child.setThrough(true);
   child.setPriorityType(0);
   if($gameMap.distance(child.x,child.y,$gamePlayer.x,$gamePlayer.y)>2)child.locate($gamePlayer.x,$gamePlayer.y);
  }else if(child && stage>=3){
   child.locate(52,15);
   child.setDirection(2);
   child.setThrough(false);
   child.setPriorityType(1);
  }
 }
 // Panfletagem em Corazon. A cortesia só passa a false quando é usada.
 // A Patrulha Desaparecida. O contador registra três pistas e três ondas.
 const patrolQuest='patrulha_corazon';
 const squads=[[11,12],[13,14,15],[16,17,18,19]];
 catalog[patrolQuest]={id:patrolQuest,title:'A Patrulha Desaparecida',description:'Siga a trilha leste do Trevo com Totó. Encontre a patrulha e proteja o resgate.',
  group:'patrulha_corazon',type:'interact',key:patrolQuest,quantity:6,gold:600,exp:0,reputation:0,requiredRep:0,rewardItem:0,repeatable:false,cooldown:0};
 ids.push(patrolQuest);
 function patrolUnlocked(){const s=core.data().corazonStory;return !!(s?.guildMember && s.ogreDefeated && s.cloakReceived);}
 const restQuest='descanso_corazon';
 catalog[restQuest]={id:restQuest,title:'Uma noite de descanso',description:'Durma em casa ou na pousada de Corazon depois do resgate da patrulha.',
  group:'historia_corazon',type:'interact',key:restQuest,quantity:1,gold:7500,exp:0,reputation:0,requiredRep:0,rewardItem:0,repeatable:false,cooldown:0};
 ids.push(restQuest);
 const restRecord=()=>record(restQuest);
 core.on('overnightRest',event=>{
  const r=restRecord(),map=$gameMap.mapId();
  if(!r?.active||event?.vigil||![24,30,31].includes(map))return;
  r.slept=map;
  r.pending=true;
 });
 // A chegada em Corazon também atende aos saves que já saíram da Guilda.
 const startMonths=Game_Map.prototype.setupStartingEvent;
 Game_Map.prototype.setupStartingEvent=function(){
  const records=$gameSystem?._luliEngine?.quests?.records;
  if(records?.[patrolQuest]?.done && !$gameMessage.isBusy() && !$gamePlayer.isTransferring()){
   const r=records[restQuest];
   if(!r&&this.mapId()===23){
    const previous=data().tracked;
    if(accept(restQuest,'historia_corazon').ok){
     restRecord().previous=previous;
     data().tracked=restQuest;
     this._interpreter.setup($dataCommonEvents[8].list,0);
     return true;
    }
   }
   if(r?.pending&&r.active){
    r.pending=false;
    this._interpreter.setup($dataCommonEvents[7].list,0);
    return true;
   }
  }
  return startMonths.call(this);
 };
 const joannaPage=Game_Event.prototype.findProperPageIndex;
 Game_Event.prototype.findProperPageIndex=function(){
  if(this.event()?.note==='<JoannaMeses>'&&!restRecord()?.reunion)return -1;
  return joannaPage.call(this);
 };
 let panel;
 function clearCard(){
  if(!panel)return;
  const old=panel;
  panel=null;
  old.parent?.removeChild(old);
  old.bitmap.destroy();
  old.destroy({children:true,texture:false,baseTexture:false});
 }
 core.months={
  clear:clearCard,
  show(index){
   clearCard();
   const scene=SceneManager._scene,w=Graphics.width,h=Graphics.height;
   const base=new Bitmap(w,h);
   const current=panel=new Sprite(base);
   scene.addChildAt(current,scene.getChildIndex(scene._windowLayer));
   const title=['Primeiro mês','Segundo mês','Três meses depois'][index-1];
   function draw(pic){
    if(current!==panel)return;
    base.gradientFillRect(0,0,w,h,['#263f60','#306452','#8b4a39'][index-1],'#101526',true);
    if(pic){
     const k=Math.min(w/pic.width,h/pic.height),a=pic.width*k,b=pic.height*k;
     base.blt(pic,0,0,pic.width,pic.height,(w-a)/2,(h-b)/2,a,b);
     base.gradientFillRect(0,0,w,100,'rgba(0,0,0,.7)','rgba(0,0,0,0)',true);
    }
    base.fontFace=$gameSystem.mainFontFace();
    base.fontSize=pic?30:40;base.textColor='#fff0cf';
    base.drawText(title,0,pic?12:h*.31,w,68,'center');
    if(!pic)base.fillRect(w*.4,h*.31+76,w*.2,2,'#deb780');
   }
   draw(null);
   const name='Corazon_Meses_0'+index;
   if(Utils.isNwjs()){
    const path=require('path'),root=process.mainModule?.filename?path.dirname(process.mainModule.filename):process.cwd();
    if(!require('fs').existsSync(path.join(root,'img','pictures',name+'.png')))return;
   }
   const pic=Bitmap.load('img/pictures/'+name+'.png');
   pic.addLoadListener(()=>{draw(pic);pic.destroy();});
  },
  pay(){
   const r=restRecord();
   if(!r?.active||!r.slept)return false;
   r.count=1;
   if(!claim(restQuest,'historia_corazon').ok){r.count=0;return false;}
   const d=core.data();
   d.corazonStory=d.corazonStory||{};
   d.corazonStory.monthsInWorld=24;
   r.reunion=true;
   r.tone=$gameScreen.tone().slice();
   if(r.previous&&record(r.previous)?.active)data().tracked=r.previous;
   return true;
  },
  outside(it,returning){
   const r=restRecord(),pos={24:[9,25],30:[45,30],31:[45,10]}[r.slept];
   if(returning){
    r.reunion=false;
    $gameScreen.startTint(r.tone,1);
   }
   $gamePlayer.reserveTransfer(23,pos[0],pos[1]+(returning?1:0),2,2);
   it.setWaitMode('transfer');
  }
 };
 function patrolStep(){const r=record(patrolQuest);return r?.active?r.count:-1;}
 function patrolGoal(){
  const i=patrolStep();
  if(i>=3 && i<6)return record(patrolQuest).mode==='fight'?'Defenda a clareira · onda '+(i-2):'Fale com Gabriella na clareira';
  return ['Encontre Marcus na ponte','Fale com Lenzo após a ponte','Siga as pegadas com Totó'][i]||'Volte à Guilda';
 }
 function patrolVisible(id){
  const i=patrolStep(),mode=record(patrolQuest)?.mode;
  if(i<0)return false;
  if(id===4||id>=24&&id<=26)return i===0;
  if(id===5)return i===1;
  if(id===6)return i===2;
  if(id===7)return i>=3 && i<6 && mode==='wait';
  if(id>=11 && id<=19)return mode==='fight' && squads[i-3]?.includes(id) && !$gameSelfSwitches.value([33,id,'A']);
  if(id===20)return mode==='pause'||mode==='won';
  if(id===21||id===22)return i>=3&&i<6 || mode==='won';
  return i>=3 && ['fight','pause','won'].includes(mode);
 }
 const patrolPage=Game_Event.prototype.findProperPageIndex;
 Game_Event.prototype.findProperPageIndex=function(){
  if(this._mapId===33 && this._eventId>=4 && this._eventId<=26 && !patrolVisible(this._eventId))return -1;
  return patrolPage.call(this);
 };
 const patrolDisplay=Scene_Map.prototype.createDisplayObjects;
 Scene_Map.prototype.createDisplayObjects=function(){
  if($gameMap.mapId()===33){
   for(let id=4;id<=26;id++){
    if(!$gameMap.event(id)&&$dataMap.events[id])$gameMap._events[id]=new Game_Event(33,id);
    $gameMap.event(id)?.refresh();
   }
  }
  patrolDisplay.call(this);
 };
 function patrolRefresh(){if($gameMap.mapId()===33)$gameMap.requestRefresh();}
 function patrolRetreat(){
  const r=record(patrolQuest);
  if(r?.active && r.mode==='fight'){r.mode='wait';patrolRefresh();}
 }
 core.on('playerDefeated',patrolRetreat);
 core.on('enemyDefeated',p=>{
  if(p.mapId!==33)return;
  const r=record(patrolQuest),ids=squads[patrolStep()-3];
  if(r?.mode!=='fight'||!ids?.includes(p.eventId))return;
  if(ids.every(id=>$gameSelfSwitches.value([33,id,'A']))){
   r.count++;
   r.mode=r.count===6?'won':'pause';
   patrolRefresh();
  }
 });
 core.patrolTeam={
  available:()=>patrolUnlocked()&&!record(patrolQuest),
  active:()=>patrolStep()>=0,
  done:()=>finished(patrolQuest),
  ready:()=>patrolStep()===6,
  step:patrolStep,
  together:()=>core.companion.present(),
  accept(){
   if(this.available()&&accept(patrolQuest,patrolQuest).ok)record(patrolQuest).mode='wait';
  },
  clue(i){
   if(patrolStep()!==i||i>=3)return;
   record(patrolQuest).count++;
   patrolRefresh();
  },
  retreat:patrolRetreat,
  start(){
   const r=record(patrolQuest);
   if(!squads[patrolStep()-3]||!['pause','wait'].includes(r.mode))return;
   if(r.mode==='wait'){
    $gamePlayer.locate(32,12);$gameTemp.clearDestination();
    for(const id of [8,9,10,23]){
     const e=$gameMap.event(id);e.locate(e.event().x,e.event().y);
    }
   }
   r.mode='fight';
   r.timer=0;
   for(const id of squads[r.count-3]){
    if($gameSelfSwitches.value([33,id,'A']))continue;
    const e=$gameMap.event(id),p=e.event();
    e.locate(p.x,p.y+($gamePlayer.pos(p.x,p.y)?1:0));
   }
   patrolRefresh();
  },
  reward(){return this.ready()&&claim(patrolQuest,patrolQuest).ok;},
  assist(s,live,fx){
   const r=record(patrolQuest);
   if(s.id!==33||r?.mode!=='fight'||!live.length)return;
   r.timer=(r.timer||0)+1;
   if(r.timer%180)return;
   const unit=[8,9,10][(r.timer/180-1)%3],npc=$gameMap.event(unit);
   const dist=t=>$gameMap.distance(npc.x,npc.y,t.x,t.y);
   const enemy=live.filter(e=>e.event.eventId()>=11 && e.event.eventId()<=19).sort((a,b)=>dist(a.event)-dist(b.event))[0];
   if(!enemy)return;
   npc.turnTowardCharacter(enemy.event);
   npc.jump(0,0);
   if(unit===8){
    enemy.stun=Math.max(75,enemy.stun||0);
    fx(enemy.event,'Ferdnando · Atordoado!','#a8eaff');
   }else if(unit===9){
    const hit=Math.min(45,enemy.b.hp-1);
    if(hit>0){enemy.b.gainHp(-hit);fx(enemy.event,'Marcus  −'+hit,'#ffd982');}
   }else{
    const a=$gameParty.leader(),hp=Math.min(a.mhp-a.hp,Math.ceil(a.mhp*0.12));
    if(hp>0 && a.isAlive()){a.gainHp(hp);fx($gamePlayer,'Lenzo  +'+hp+' PV','#91ffb0');}
   }
  }
 };

 const trailStep=Game_Player.prototype.increaseSteps;
 Game_Player.prototype.increaseSteps=function(){
  trailStep.call(this);
  if($gameMap.mapId()===33 && patrolStep()===2 && !$gameMap.isEventRunning()
    && $gameMap.distance(this.x,this.y,20,12)<=3){
   const r=record(patrolQuest);
   if(core.companion.present()||!r.missingDog){
    r.missingDog=!core.companion.present();
    $gameMap.event(6)?.start();
   }
  }
 };
 const flyers='panfletagem_corazon';
 const guests=['Lázaro','Kaiana','Everto'];
 catalog[flyers]={id:flyers,title:'Pousada de portas abertas',description:'Convide Lázaro, Kaiana e Everto em Corazon. Depois, volte à pousadeira.',
  group:'divulgacao_corazon',type:'interact',key:flyers,quantity:3,gold:100*guests.length,exp:0,reputation:0,requiredRep:0,rewardItem:0,repeatable:false,cooldown:0};
 ids.push(flyers);
 function canPromote(){
  const r=record(mystery);
  return !!r?.done && !!r.vigilPaid && r.freeNight===false;
 }
 function invited(i){const r=record(flyers);return !!(r?.done || r?.guests?.includes(i));}
 core.flyers={
  offer:()=>canPromote() && !record(flyers),
  accept(){
   if(this.offer() && accept(flyers,'divulgacao_corazon').ok)record(flyers).guests=[];
  },
  active:()=>!!record(flyers)?.active && canPromote(),
  invite(i){
   if(!this.active() || invited(i) || ![0,1,2].includes(i))return;
   const r=record(flyers);
   r.guests.push(i);
   r.count=r.guests.length;
   $gameMap.event(29+i).refresh();
  },
  ready(){return this.active() && record(flyers).count===3;},
  pending(){return this.ready() || (finished(flyers) && !record(flyers).commissionPaid);},
  finish(){
   if(!this.pending())return false;
   const r=record(flyers),gold=catalog[flyers].gold;
   if(r.done){
    // Missões concluídas antes da inclusão da comissão.
    if($gameParty.gold()+gold>$gameParty.maxGold())return false;
    r.commissionPaid=true;
    $gameParty.gainGold(gold);
   }else{
    if(!claim(flyers,'divulgacao_corazon').ok)return false;
    r.commissionPaid=true;
   }
   return true;
  }
 };
 const familyPage=Game_Event.prototype.findProperPageIndex;
 Game_Event.prototype.findProperPageIndex=function(){
  if(this._mapId===24 && [6,7,8].includes(this._eventId) && familyStage()!==6)return -1;
  if(this._mapId===23 && this._eventId>=29 && this._eventId<=31 && invited(this._eventId-29))return -1;
  if(this._mapId===24 && this._eventId>=12 && this._eventId<=14 && !invited(this._eventId-12))return -1;
  return familyPage.call(this);
 };
 const onFamilyMapLoaded=Scene_Map.prototype.createDisplayObjects;
 Scene_Map.prototype.createDisplayObjects=function(){

  if($gameMap.mapId()===23){
   for(const id of [29,30,31]){
    if(!$gameMap.event(id))$gameMap._events[id]=new Game_Event(23,id);
   }
   // Saves feitos quando os três eventos ainda não tinham imagem.
   for(const id of [26,27,28]){
    const e=$gameMap.event(id);
    if(e && !e._erased && !e._characterName && e.page?.())e.setupPage();
   }
  }
  if($gameMap.mapId()===24){
   for(const id of [6,7,8,9,10,11,12,13,14]){
    if(!$gameMap.event(id))$gameMap._events[id]=new Game_Event(24,id);
   }
  }
  arrangeFamily();
  onFamilyMapLoaded.call(this);
 };
 const familyStep=Game_Player.prototype.increaseSteps;
 Game_Player.prototype.increaseSteps=function(){
  familyStep.call(this);
  if($gameMap.mapId()!==23 || familyStage()!==2)return;
  const child=$gameMap.event(28);
  if(!child)return;
  child.setMoveSpeed(this.realMoveSpeed());
  const x=Math.round(this._realX),y=Math.round(this._realY);
  if(Math.abs(child.x-x)+Math.abs(child.y-y)>1)child.locate(x,y);
  else if(!child.pos(x,y))child.moveStraight(x>child.x?6:x<child.x?4:y>child.y?2:8);
 };
 core.familyTalk=function(who){
  const stage=familyStage(), host=who===3;
  $gameMessage.setFaceImage(host?'People1':'Familia_Turistas_Faces_MZ',host?4:who);
  $gameMessage.setSpeakerName(['Caio','Laura','Zé','Pousadeira'][who]);
  const say=text=>text.split('|').forEach(line=>$gameMessage.add(line));
  if(host){
   if(stage<3)return say('Espero que aproveite Corazon!');
   if(stage===3){
    accept(inn,'familia_corazon');
    return say('Estou esperando uma família de|turistas aqui. Você poderia|trazê-los para mim?');
   }
   if(stage===4)return say('Basta indicar o caminho e voltar|para me avisar.');
   if(stage===5){
    if(!settle(inn))return say('Abra espaço para o ouro e volte.');
    arrangeFamily();
    return say('Luna: Já indiquei o caminho!|Que bom! Eles acabaram de chegar.|Sua comissão é de '+commission+' G.');
   }
   return say('A família já está instalada!');
  }
  if(stage===0){
   if(who===2)return say('Mãe? Pai? Onde vocês estão?');
   accept(rescue,'familia_corazon');
   return say('Nosso filho Zé se perdeu!|Luna, pode encontrá-lo e trazê-lo|de volta? Pagaremos 1000 G.');
  }
  if(stage===1){
   if(who!==2)return say('Por favor, encontre nosso Zé!');
   record(rescue).count=1;
   arrangeFamily();
   return say('Você viu meus pais?|Vou seguir você, Luna!');
  }
  if(stage===2){
   if(who===2)return say('Vamos procurar meus pais!');
   if(!settle(rescue))return say('Abra espaço para o ouro e volte.');
   arrangeFamily();
   return say('Zé! Que alívio!|Obrigado por trazê-lo, Luna.|Aqui estão os 1000 G prometidos.');
  }
  if(stage===3)return say('Agora precisamos achar a pousada.');
  if(stage===4){
   record(inn).count=1;
   $gameMessage.setSpeakerName('Luna');
   $gameMessage.setFaceImage('Luli_Faceset_576x288',4);
   return say('A pousada fica a oeste, ao sul|da Guilda. Procurem a placa|ao lado da porta. Já esperam vocês!');
  }
  say(stage===5?'Achamos o caminho! Pode avisar|a pousadeira.':'Estamos adorando a estadia!');
 };
 function finished(id){var r=record(id);return !!r&&r.done>0;}
 function pendingResidents(){return residents.filter(function(id){return !finished(id);});}
 function data(){var d=core.data();if(!d.quests)d.quests={};var s=d.quests;s.records=s.records||{};s.reputation=number(s.reputation,0,0,999999999);s.tracked=Object.prototype.hasOwnProperty.call(catalog,s.tracked)?s.tracked:'';return s;}
 function record(id){var r=data().records;return Object.prototype.hasOwnProperty.call(r,id)?r[id]:null;}
 function guildPopularity(){
  var records=data().records,total=0;
  for(var id of ids){
   var quest=catalog[id];
   if(quest.group==='guilda'&&Object.prototype.hasOwnProperty.call(records,id)){
    if(finished(id))total+=quest.reputation;
   }
  }
  return Math.min(999999999,total);
 }
 function reputationReward(q,completed){return q.group==='guilda'&&completed>0?0:q.reputation;}
 function goldReward(q,completed){return q.group==='guilda'&&q.repeatable&&completed>0?Math.floor(q.gold/2):q.gold;}
 function valid(q){return !!q&&(!q.mapId||!!$dataMapInfos[q.mapId])&&(q.type!=='kill'||!!($dataEnemies[q.enemyId]&&$dataEnemies[q.enemyId].name))&&(['collect','deliver'].indexOf(q.type)<0||!!($dataItems[q.itemId]&&$dataItems[q.itemId].name))&&(q.type!=='discover'||!!q.mapId)&&(q.type!=='interact'||!!q.key)&&(!q.rewardItem||!!($dataItems[q.rewardItem]&&$dataItems[q.rewardItem].name));}
 function count(q,r){if(!r)return 0;if(q.type==='home')return core.housing.corazonCare(q.key);if(q.type==='deliver'){var carried=$gameParty.numItems($dataItems[q.itemId]);if(q.id==='reliquia'&&core.world&&core.world.data().collected[q.itemId]>0)return Math.max(1,carried);return carried;}if(q.type==='discover')return core.world&&core.world.data().regions[q.mapId]?1:0;return number(r.count,0,0,q.quantity);}
 function status(id){if(id===restQuest&&!finished(patrolQuest))return {state:'locked',done:0,count:0};if(id===patrolQuest&&!patrolUnlocked())return {state:'locked',count:0,done:0};if(id===flyers&&!canPromote())return {state:'locked',count:0,done:0};var q=catalog[id];if(!valid(q))return {state:'invalid',count:0,done:0};var s=data(),r=record(id),done=r?r.done||0:0;
  if(r&&r.active){var c=Math.min(q.quantity,count(q,r));return {state:c>=q.quantity?'ready':'active',count:c,done:done};}
  if(done&&!q.repeatable)return {state:'complete',count:q.quantity,done:done};
  if(id===referral&&pendingResidents().length)return {state:'locked',count:0,done:done};
  if(s.reputation<q.requiredRep)return {state:'locked',count:0,done:done};
  if(r&&r.due>core.data().clock)return {state:'cooldown',count:0,done:done,seconds:Math.ceil((r.due-core.data().clock)/60)};
  return {state:'available',count:0,done:done};
 }
 function canAccess(q,group){return typeof group==='string'&&(!group||group===q.group)&&(q.group!=='guilda'||finished(referral));}
 const patrol='patrulha';
 const expeditionIds=['regiao_14','regiao_15','regiao_16','regiao_17'];
 function guildBoard(){
  const s=data(), g=s.guildOffers||(s.guildOffers={});
  const optionalIds=ids.filter(id=>catalog[id].group==='guilda'&&catalog[id].repeatable&&valid(catalog[id]));
  const expedition=finished(patrol)?expeditionIds.find(id=>!finished(id)):null;
  if(g.waiting)return {optional:null,expedition:expedition};
  if(!finished(patrol))return {optional:patrol,expedition:null};
  if(!optionalIds.includes(g.optional)){
   const active=optionalIds.find(id=>record(id)?.active);
   const start=(optionalIds.indexOf(g.last)+1)%optionalIds.length;
   const rotated=optionalIds.slice(start).concat(optionalIds.slice(0,start));
   g.optional=active||rotated.find(id=>status(id).state==='available')||null;
  }
  return {optional:g.optional,expedition:expedition};
 }
 function dismiss(id){
  if(!id||!finished(referral)||guildBoard().optional!==id)return {ok:false,reason:'Nenhum pedido para dispensar.'};
  const s=data(),r=record(id),g=s.guildOffers;
  if(r){r.active=false;r.count=0;r.due=0;}
  if(s.tracked===id)s.tracked='';
  g.last=id;g.optional=null;g.waiting=true;
  return {ok:true,reason:'Tudo bem. Volte amanhã.'};
 }
 core.on('overnightRest',function(){
  const g=data().guildOffers;
  if(g)g.waiting=false;
 });
 function accept(id,group){var q=catalog[id];if(!valid(q)||!canAccess(q,group)||(q.group==='guilda'&&![guildBoard().optional,guildBoard().expedition].includes(id))||status(id).state!=='available')return {ok:false,reason:'Missão indisponível neste mural.'};var s=data(),old=record(id);s.records[id]={active:true,count:0,done:old?old.done||0:0,due:0};if(!s.tracked)s.tracked=id;if(id===expeditionIds[0]&&!$gameSelfSwitches.value([6,20,'D']))$gameSelfSwitches.setValue([6,20,'C'],true);core.emit('questAccepted',{id:id});return {ok:true,reason:'Missão aceita: '+q.title};}
 function claim(id,group){var q=catalog[id];if(!valid(q)||!canAccess(q,group)||status(id).state!=='ready')return {ok:false,reason:'Objetivo incompleto ou NPC incorreto.'};
  var gold=goldReward(q,status(id).done);
  if($gameParty.gold()+gold>$gameParty.maxGold())return {ok:false,reason:'Sem espaço para a recompensa em ouro.'};
  var item=q.rewardItem?$dataItems[q.rewardItem]:null,delivery=q.type==='deliver'?$dataItems[q.itemId]:null;
  if(item&&$gameParty.numItems(item)+q.rewardQty-(item===delivery?q.quantity:0)>$gameParty.maxItems(item))return {ok:false,reason:'Sem espaço para o item de recompensa.'};
  var s=data(),r=record(id),reputation=reputationReward(q,r.done||0);r.active=false;r.count=0;r.done=(r.done||0)+1;r.due=core.data().clock+q.cooldown*60;
  if(q.group==='guilda'&&q.repeatable&&s.guildOffers){s.guildOffers.last=id;s.guildOffers.optional=null;}
  if(delivery)$gameParty.loseItem(delivery,q.quantity,false);$gameParty.gainGold(gold);if(item)$gameParty.gainItem(item,q.rewardQty);
  if(q.exp)for(var a of $gameParty.allMembers())a.changeExp(a.currentExp()+Math.round(q.exp*a.finalExpRate()),false);
  s.reputation=Math.min(999999999,s.reputation+reputation);if(s.tracked===id)s.tracked='';core.emit('questCompleted',{id:id,group:q.group,reputation:reputation,gold:gold,exp:q.exp,completed:r.done});
  return {ok:true,reason:'Recebeu '+gold+' G, '+q.exp+' EXP e '+reputation+' reputação.'};
 }
 function advance(type,payload){for(var id of ids){var q=catalog[id],r=record(id);if(!r||!r.active||q.type!==type||(q.mapId&&q.mapId!==payload.mapId))continue;
   if(type==='kill'&&q.enemyId!==payload.enemyId||type==='collect'&&q.itemId!==payload.itemId||type==='interact'&&q.key!==payload.key)continue;
   r.count=Math.min(q.quantity,(r.count||0)+(type==='collect'?number(payload.count,0,0,9999):1));
  }}
 core.on('enemyDefeated',function(e){advance('kill',e);});core.on('resourceCollected',function(e){advance('collect',e);});
 function track(id){var s=data(),st=status(id).state;if(st!=='active'&&st!=='ready')return {ok:false,reason:'Aceite uma missão para acompanhar.'};s.tracked=s.tracked===id?'':id;return {ok:true,reason:s.tracked?'Missão acompanhada.':'Acompanhamento removido.'};}
 function objective(q){if(q.id===restQuest)return 'Durma em casa ou na pousada';if(q.id===patrolQuest)return patrolGoal();if(q.id===flyers)return core.flyers.ready()||finished(flyers)?'Volte à pousadeira':'Convide os três turistas';if(q.id===mystery)return nightActive()?'Diabretes no corredor':'Volte à pousadeira';if(q.id===rescue||q.id===inn)return familyObjective(q.id);if(q.type==='home')return 'Cuide de uma casa de Corazon';if(q.id===referral)return 'Apresente-se à atendente da Guilda';var name;if(q.type==='kill'){name=$dataEnemies[q.enemyId].name;return 'Derrotar '+q.quantity+' × '+name;}
  if(q.type==='collect'||q.type==='deliver'){name=$dataItems[q.itemId].name;return (q.type==='collect'?'Coletar ':'Entregar ')+q.quantity+' × '+name;}
  if(q.type==='discover')return 'Descobrir: '+$dataMapInfos[q.mapId].name;return 'Interagir: '+q.key;}
 var labels={invalid:'Inválida',ready:'Para resgatar',active:'Em andamento',complete:'Concluída',locked:'Bloqueada',cooldown:'Em renovação',available:'Disponível'};
 function entries(group){return ids.filter(function(id){var q=catalog[id];return valid(q)&&(group===null?!!record(id):canAccess(q,group));});}
 core.quests={data:data,expeditionsComplete:()=>expeditionIds.every(finished),guildBoard:guildBoard,dismiss:dismiss,guildPopularity:guildPopularity,catalog:catalog,ids:ids.slice(),status:status,accept:accept,claim:claim,track:track,entries:entries,interact:function(key,map){advance('interact',{key:str(key),mapId:map});},objective:objective,tracked:function(){var id=data().tracked,q=catalog[id];if(!valid(q))return null;var st=status(id);return st.state==='active'||st.state==='ready'?{title:q.title,count:st.count,total:q.quantity,ready:st.state==='ready'}:null;}};
 // UI uses only standard MZ windows; game logic remains independently testable.
 function open(group){SceneManager.push(Scene_LuliQuests);SceneManager.prepareNextScene(group);}
 function guildMessage(interpreter,lines){
  $gameMessage.setSpeakerName('Atendente da Guilda');
  for(var line of lines)$gameMessage.add(line);
  interpreter.setWaitMode('message');
 }
 PluginManager.registerCommand(NAME,'board',function(a){
  var group=str(a.group);
  if(group!=='guilda'||finished(referral)){open(group);return;}
  var pending=pendingResidents();
  if(pending.length){
   guildMessage(this,['Antes de confiar um contrato a alguém,','precisamos de uma recomendação da vila.','Fale com o guia e entregue os pedidos dos moradores.','Faltam '+pending.length+' de '+residents.length+' pedidos.']);
   return;
  }
  var progress=status(referral).state;
  if(progress==='active'||progress==='ready'){
   if(progress==='active')advance('interact',{key:'recepcao_guilda',mapId:9});
   if(claim(referral,'moradores').ok){
    guildMessage(this,['O guia contou como você ajudou a vila.','É disso que precisamos aqui na Guilda.','Bem-vinda, Luli! Fale comigo para ver os contratos.']);
    return;
   }
  }
  guildMessage(this,['Você já ajudou os moradores.','Pegue a recomendação no quadro do guia','e volte aqui para se apresentar.']);
 });
 PluginManager.registerCommand(NAME,'journal',function(){open(null);});
 PluginManager.registerCommand(NAME,'interact',function(a){core.quests.interact(a.key,$gameMap.mapId());});
 if(typeof Window_Command==='undefined'||typeof Scene_MenuBase==='undefined')return;
 class Window_LuliQuestDetail extends Window_Base{
  setQuest(id,group,message){this.contents.clear();this.resetFontSettings();this.contents.fontSize=20;var w=this.innerWidth,h=this.lineHeight(),y=0,q=catalog[id],self=this;
   function line(t,color){if(y+h>self.innerHeight)return;if(color)self.changeTextColor(color);else self.resetTextColor();self.drawText(t,0,y,w);y+=h;}
   function wrap(t){var words=String(t).split(/\s+/),buf='';for(var word of words){var next=buf?buf+' '+word:word;if(buf&&self.textWidth(next)>w){line(buf);buf=word;}else buf=next;}if(buf)line(buf);}
   var reputation='Reputação: '+data().reputation;
   if(group==='guilda')reputation+=' · Guilda: '+guildPopularity();
   line(reputation,ColorManager.systemColor());
   if(message==='Tudo bem. Volte amanhã.'){line('Atendente da Guilda',ColorManager.systemColor());wrap(message);wrap('Durma na pousada ou na cama de casa.');return;}
   if(!q||!valid(q)){line('Nenhuma missão registrada.');wrap('Visite a guilda ou converse com os moradores.');return;}
   var st=status(id);if(group==='guilda'&&expeditionIds.includes(id)&&st.state==='available')line('Expedição recomendada','#ffe28a');wrap(q.title);line(labels[st.state]+(q.repeatable?' · Contrato':' · Única'),ColorManager.systemColor());
   if(group===null&&(st.state==='active'||st.state==='ready'))line(data().tracked===id?'Acompanhada · toque ou OK para ocultar':'Toque ou OK para mostrar no HUD',ColorManager.systemColor());
   wrap(q.description);wrap(objective(q));if(q.mapId&&['kill','collect','interact'].indexOf(q.type)>=0)wrap('Local: '+$dataMapInfos[q.mapId].name);
   line('Progresso: '+st.count+'/'+q.quantity+' | Resgates: '+st.done);
   line('Prêmio: '+goldReward(q,st.done)+' G / '+q.exp+' EXP');line('Reputação: +'+reputationReward(q,st.done));
   if(q.rewardItem)wrap('Item: '+q.rewardQty+' × '+$dataItems[q.rewardItem].name);
   if(st.state==='locked')line('Exige reputação '+q.requiredRep);
   if(st.state==='cooldown')line('Renova em '+st.seconds+' s ativos');
   if(message)wrap(message);else if(group===null)wrap(st.state==='active'||st.state==='ready'?'OK: acompanhar / retirar acompanhamento.':'Resgate no NPC ou mural de origem.');else if(st.state==='available')line('OK: aceitar');else if(st.state==='ready')line('OK: resgatar recompensa');else line('ESC: voltar');
  }
 }
 class Window_LuliQuestList extends Window_Command{
  initialize(rect,group){this._group=group;super.initialize(rect);this.contents.fontSize=20;this.refresh();}
  resetFontSettings(){super.resetFontSettings();if(this.contents)this.contents.fontSize=20;}
  makeCommandList(){
   var quests=entries(this._group);
   if(this._group==='guilda'){
    this.addCommand('Missões opcionais','section',false);
    const board=guildBoard();
    if(board.optional){
     this.addCommand(catalog[board.optional].title,'quest',true,board.optional);
     this.addCommand('Dispensar pedido','dismiss',true,board.optional);
    }else if(data().guildOffers.waiting)this.addCommand('Volte amanhã','section',false);
    this.addCommand('Missões de expedição','section',false);
    if(board.expedition)this.addCommand(catalog[board.expedition].title,'quest',true,board.expedition);
   }else{
    for(var id of quests)this.addCommand(catalog[id].title,'quest',true,id);
   }
   this.addCommand('Voltar','cancel');
  }
  drawItem(index){
   var command=this._list[index],rect=this.itemLineRect(index);
   this.resetTextColor();
   this.changePaintOpacity(true);
   if(command.symbol==='section'){
    this.changeTextColor(ColorManager.systemColor());
    this.drawText(command.name,rect.x,rect.y,rect.width);
    return;
   }
   if(command.symbol!=='quest'){
    super.drawItem(index);
    return;
   }
   var st=status(command.ext),tracked=data().tracked===command.ext;
   if(st.state==='available'){
    this.contents.drawCircle(rect.x+9,rect.y+rect.height/2,5,'#76e59a');
   }else if(st.state==='complete'){
    this.changeTextColor('#76e59a');
    this.drawText('OK',rect.x,rect.y,32);
   }else if(st.state==='ready'||tracked){
    this.changeTextColor(ColorManager.systemColor());
    this.drawText(tracked?'★':'!',rect.x,rect.y,32);
   }
   this.resetTextColor();
   if(this._group==='guilda'&&expeditionIds.includes(command.ext)&&st.state==='available'){
    this.changeTextColor('#ffe28a');this.contents.outlineColor='#815b21';this.contents.outlineWidth=5;
   }
   this.drawText(command.name,rect.x+34,rect.y,rect.width-34);
   this.resetFontSettings();
  }
  updateHelp(){if(this._helpWindow)this._helpWindow.setQuest(this.currentExt(),this._group,'');}
 }
 class Scene_LuliQuests extends Scene_MenuBase{
  prepare(group){this._group=group;}
  helpAreaHeight(){return 0;}
  create(){super.create();var y=this.mainAreaTop(),h=this.mainAreaHeight(),w=Graphics.boxWidth,lw=Math.floor(w*0.43);var group=this._group==null?null:this._group;
   this._list=new Window_LuliQuestList(new Rectangle(0,y,lw,h),group);this._detail=new Window_LuliQuestDetail(new Rectangle(lw,y,w-lw,h));this.addWindow(this._detail);this.addWindow(this._list);
   if(group==='guilda')this._list.select(this._list._list.findIndex(c=>c.enabled));
   this._list.setHelpWindow(this._detail);this._list.setHandler('quest',this.action.bind(this));this._list.setHandler('dismiss',this.dismissOffer.bind(this));this._list.setHandler('cancel',this.popScene.bind(this));
  }
  dismissOffer(){
   var win=this._list,result=dismiss(win.currentExt());
   win.refresh();win.select(win._list.findIndex(c=>c.enabled));win.activate();
   this._detail.setQuest(win.currentExt(),win._group,result.reason);
  }
  action(){var win=this._list,id=win.currentExt(),group=win._group,st=status(id),r;
   if(group===null)r=track(id);else if(st.state==='available')r=accept(id,group);else if(st.state==='ready')r=claim(id,group);else r={ok:false,reason:'Nenhuma ação disponível.'};
   if(!r.ok)SoundManager.playBuzzer();win.refresh();win.selectExt(id);if(win.currentExt()!==id||win.currentSymbol()!=='quest')win.select(win._list.findIndex(c=>c.enabled));win.activate();this._detail.setQuest(id,group,r.reason);
  }
 }
 var add=Window_MenuCommand.prototype.addOriginalCommands;Window_MenuCommand.prototype.addOriginalCommands=function(){add.call(this);this.addCommand('Missões','luliQuests',true);};
 var create=Scene_Menu.prototype.createCommandWindow;Scene_Menu.prototype.createCommandWindow=function(){create.call(this);this._commandWindow.setHandler('luliQuests',function(){open(null);});};
})();
