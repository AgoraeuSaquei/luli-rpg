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
 function status(id){var q=catalog[id];if(!valid(q))return {state:'invalid',count:0,done:0};var s=data(),r=record(id),done=r?r.done||0:0;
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
 function objective(q){if(q.type==='home')return 'Cuide de uma casa de Corazon';if(q.id===referral)return 'Apresente-se à atendente da Guilda';var name;if(q.type==='kill'){name=$dataEnemies[q.enemyId].name;return 'Derrotar '+q.quantity+' × '+name;}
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
