/*:
 * @target MZ
 * @plugindesc v0.8.0 - Bestiário, descobertas, patrimônio e conquistas permanentes.
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_Housing
 * @param enemies
 * @text Inimigos do catálogo
 * @type enemy[]
 * @default ["7"]
 * @param resources
 * @text Itens do catálogo
 * @type item[]
 * @default ["31","32","33","34","37"]
 * @param regions
 * @text Mapas do catálogo
 * @type number[]
 * @default ["5","6","7","8"]
 * @param achievements
 * @text Catálogo de conquistas
 * @type struct<LuliAchievement>[]
 * @default []
 * @command open
 * @text Abrir coleções
 * @help Menu > Coleções. Configure os IDs dos itens, inimigos e regiões.
 * Mapas precisam da nota <Luli Region: Nome> para serem descobertos.
 * Inimigos derrotados, recursos coletados e regiões já registrados pelas
 * versões anteriores são aproveitados. Itens vendidos antes da instalação
 * que não tenham registro de coleta não podem ser reconstruídos.
 * Conquistas são resgatadas manualmente uma única vez. IDs devem ser estáveis.
 * Não edite os dados salvos diretamente. Recompensas não são automáticas.
 * Métricas: kills, collected (quantidade natural), resources (tipos),
 * regions, quests, reputation, bond, properties, furniture, treasures,
 * bestiary (tipos), gold (maior saldo observado).
 */
/*~struct~LuliAchievement:
 * @param id
 * @text ID único e estável
 * @type string
 * @param title
 * @text Título / troféu
 * @type string
 * @param metric
 * @text Métrica
 * @type select
 * @option Monstros derrotados
 * @value kills
 * @option Recursos coletados (quantidade)
 * @value collected
 * @option Recursos descobertos (tipos)
 * @value resources
 * @option Regiões descobertas
 * @value regions
 * @option Missões concluídas
 * @value quests
 * @option Reputação
 * @value reputation
 * @option Nível de vínculo
 * @value bond
 * @option Propriedades compradas
 * @value properties
 * @option Móveis comprados
 * @value furniture
 * @option Tesouros de Tóto
 * @value treasures
 * @option Tipos de monstros derrotados
 * @value bestiary
 * @option Maior saldo de ouro
 * @value gold
 * @default kills
 * @param target
 * @text Objetivo
 * @type number
 * @min 1
 * @default 1
 * @param gold
 * @text Prêmio em ouro
 * @type number
 * @min 0
 * @default 50
 * @param item
 * @text Item opcional de prêmio
 * @type item
 * @default 0
 * @param quantity
 * @text Quantidade do item
 * @type number
 * @min 1
 * @max 99
 * @default 1
 */
(function(){
 'use strict';
 var NAME='Luli_Collections',core=window.LuliEngine,p=PluginManager.parameters(NAME);
 if(!core)throw new Error(NAME+' requer Luli_Core.');
 var metrics={kills:'Monstros derrotados',collected:'Recursos coletados',resources:'Tipos de recursos descobertos',regions:'Regiões descobertas',quests:'Missões concluídas',reputation:'Reputação',bond:'Nível de vínculo',properties:'Propriedades compradas',furniture:'Móveis comprados',treasures:'Tesouros de Tóto',bestiary:'Tipos de monstros derrotados',gold:'Maior saldo de ouro'};
 var own=function(o,k){return Object.prototype.hasOwnProperty.call(o,k);};
 function number(v,f,min,max){var n=Number(v);return Number.isInteger(n)&&n>=min&&n<=max?n:f;}
 function parse(raw){try{var a=JSON.parse(raw||'[]');return Array.isArray(a)?a:[];}catch(e){console.warn(NAME+' configuração inválida',e);return [];}}
 function ids(raw){return Array.from(new Set(parse(raw).map(Number).filter(function(n){return Number.isInteger(n)&&n>0;})));}
 var enemyIds=ids(p.enemies),resourceIds=ids(p.resources),regionIds=ids(p.regions),catalog=new Map();
 parse(p.achievements).forEach(function(raw){var r;try{r=typeof raw==='string'?JSON.parse(raw):raw;}catch(e){return;}if(!r)return;var id=String(r.id||''),target=number(r.target,0,1,999999999),metric=String(r.metric||'');if(!/^[a-zA-Z0-9_-]{1,48}$/.test(id)||(id in Object.prototype||id==='prototype')||catalog.has(id)||!own(metrics,metric)||!target||!String(r.title||'').trim()){console.warn(NAME+' conquista inválida',r);return;}catalog.set(id,{id:id,title:String(r.title).slice(0,80),metric:metric,target:target,gold:number(r.gold,0,0,99999999),item:number(r.item,0,0,999999),quantity:number(r.quantity,1,1,99)});});
 function data(){var d=core.data();if(!d.collections||typeof d.collections!=='object')d.collections={};var c=d.collections;c.items=c.items||{};c.unlocked=c.unlocked||{};c.claimed=c.claimed||{};c.peakGold=Math.max(0,Number(c.peakGold)||0);return c;}
 function sum(o){return Object.keys(o||{}).reduce(function(s,k){return s+Math.max(0,Number(o[k])||0);},0);}
 function countTrue(o){return Object.keys(o||{}).filter(function(k){return o[k]===true;}).length;}
 function validId(table,id){return !!(table&&table[id]&&table[id].name);}
 function allIds(config,records,table){return Array.from(new Set(config.concat(Object.keys(records||{}).map(Number)))).filter(function(n){return validId(table,n);}).sort(function(a,b){return a-b;});}
 function world(){return core.world?core.world.data():{collected:{},regions:{}};}
 // Backfill from verifiable prior data only; avoid counting purchases or harvest twice.
 function sync(){var c=data(),w=world();if($gameParty){resourceIds.forEach(function(id){if(!validId($dataItems,id))return;var n=Math.max($gameParty.numItems($dataItems[id]),Number(w.collected[id])||0,Number(c.items[id])||0);if(n>0)c.items[id]=n;});c.peakGold=Math.max(c.peakGold,$gameParty.gold());}return c;}
 function enemies(){var k=core.data().stats.kills;return allIds(enemyIds,k,$dataEnemies).map(function(id){var n=Number(k[id])||0,e=$dataEnemies[id];return {id:id,name:n?e.name:'???',count:n,known:n>0,hp:n?e.params[0]:0,exp:n?e.exp:0,gold:n?e.gold:0};});}
 function resources(){var c=sync(),w=world();return allIds(resourceIds,{},$dataItems).map(function(id){var n=Number(c.items[id])||0,h=Number(w.collected[id])||0;return {id:id,name:n?$dataItems[id].name:'???',count:n,harvested:h,known:n>0,inventory:$gameParty.numItems($dataItems[id])};});}
 function regions(){var r=world().regions;return allIds(regionIds,r,$dataMapInfos).map(function(id){return {id:id,name:r[id]?r[id].name:'???',known:!!r[id]};});}
 function homes(){if(!core.housing)return [];return core.housing.properties().map(function(h){return {id:h.id,name:h.name,known:core.housing.owned(h.id),price:h.price,furniture:core.housing.furniture(h.id).map(function(f){return {id:f.id,name:f.name,owned:core.housing.hasFurniture(h.id,f.id),placed:core.housing.placed(h.id,f.id),quantity:core.housing.quantity(h.id,f.id),installed:core.housing.installedCount(h.id,f.id),available:core.housing.available(h.id,f.id)};})};});}
 function value(metric){var d=core.data(),q=core.quests?core.quests.data():{records:{},reputation:0},h=core.housing?core.housing.data():{owned:{},furniture:{}},w=world(),c=sync();switch(metric){
 case 'kills':return Number(d.stats.totalKills)||0;case 'collected':return sum(w.collected);case 'resources':return resources().filter(function(r){return r.known;}).length;case 'regions':return regions().filter(function(r){return r.known;}).length;case 'quests':return Object.keys(q.records).reduce(function(s,k){return s+(Number(q.records[k].done)||0);},0);case 'reputation':return q.reputation||0;case 'bond':return core.companion?core.companion.level():0;case 'properties':return countTrue(h.owned);case 'furniture':return countTrue(h.furniture);case 'treasures':return core.companion?countTrue(core.companion.data().treasures):0;case 'bestiary':return enemies().filter(function(e){return e.known;}).length;case 'gold':return c.peakGold;default:return 0;}}
 var evaluating=false;
 function evaluate(){if(evaluating||!$gameParty||!$gameSystem)return;evaluating=true;try{var c=sync(),cache={};catalog.forEach(function(a){if(!own(cache,a.metric))cache[a.metric]=value(a.metric);if(cache[a.metric]>=a.target&&!c.unlocked[a.id]){c.unlocked[a.id]=true;core.emit('achievementUnlocked',{id:a.id,title:a.title});}});}finally{evaluating=false;}}
 function status(id){evaluate();var a=catalog.get(id);if(!a)return null;var c=data(),claimed=c.claimed[id]===true,unlocked=c.unlocked[id]===true;return {id:id,title:a.title,metric:a.metric,target:a.target,progress:unlocked?Math.max(a.target,value(a.metric)):value(a.metric),state:claimed?'claimed':unlocked?'ready':'locked',gold:a.gold,item:a.item,quantity:a.quantity};}
 function claim(id){var a=catalog.get(id),s=status(id);if(!a||!s||s.state!=='ready')return {ok:false,reason:'Conquista indisponível ou já resgatada.'};var item=a.item?$dataItems[a.item]:null;if(a.item&&!validId($dataItems,a.item))return {ok:false,reason:'Item de recompensa inválido.'};if($gameParty.gold()+a.gold>$gameParty.maxGold()||item&&$gameParty.numItems(item)+a.quantity>$gameParty.maxItems(item))return {ok:false,reason:'Sem espaço para a recompensa.'};data().claimed[id]=true;$gameParty.gainGold(a.gold);if(item)$gameParty.gainItem(item,a.quantity);core.emit('achievementClaimed',{id:id,title:a.title,gold:a.gold});return {ok:true,reason:'Troféu resgatado! +'+a.gold+' G'+(item?' / '+a.quantity+' × '+item.name:'')};}
 // Observe actual inventory changes, including drops, rewards, and shop purchases.
 var gain=Game_Party.prototype.gainItem;Game_Party.prototype.gainItem=function(item,amount,includeEquip){var tracked=item&&DataManager.isItem(item)&&resourceIds.indexOf(item.id)>=0&&amount>0&&this===$gameParty;var before=tracked?this.numItems(item):0;var c=tracked?sync():null;gain.call(this,item,amount,includeEquip);if(tracked){var added=Math.max(0,this.numItems(item)-before);if(added){c.items[item.id]=(Number(c.items[item.id])||0)+added;evaluate();}}};
 var gold=Game_Party.prototype.gainGold;Game_Party.prototype.gainGold=function(n){gold.call(this,n);if(this===$gameParty&&$gameSystem&&n>0){var c=data();c.peakGold=Math.max(c.peakGold,this.gold());}};
 ['enemyDefeated','resourceCollected','regionDiscovered','questCompleted','bondGained','propertyBought','furnitureBought','companionTreasure'].forEach(function(e){core.on(e,evaluate);});
 var extract=DataManager.extractSaveContents;DataManager.extractSaveContents=function(contents){extract.call(this,contents);evaluate();};
 core.collections={data:data,evaluate:evaluate,enemies:enemies,resources:resources,regions:regions,homes:homes,ids:function(){return Array.from(catalog.keys());},status:status,claim:claim};
 var categories=[['bestiary','Bestiário'],['resources','Recursos e relíquias'],['regions','Regiões'],['housing','Patrimônio'],['achievements','Conquistas e troféus']];
 function entries(cat){if(cat==='bestiary')return enemies().map(function(e){return {id:String(e.id),title:e.name,mark:e.known?'✓ ':'? ',lines:e.known?['Derrotados: '+e.count,'HP base: '+e.hp,'EXP base: '+e.exp,'Ouro base: '+e.gold]:['Derrote este inimigo para revelá-lo.']};});
 if(cat==='resources')return resources().map(function(r){return {id:String(r.id),title:r.name,mark:r.known?'✓ ':'? ',lines:r.known?['Obtidos (registro): '+r.count,'Coletados na natureza: '+r.harvested,'No inventário: '+r.inventory,'Vender não apaga a descoberta.']:['Encontre este item para revelá-lo.']};});
 if(cat==='regions')return regions().map(function(r){return {id:String(r.id),title:r.name,mark:r.known?'✓ ':'? ',lines:[r.known?'Região visitada.':'Explore o mundo para descobrir.']};});
 if(cat==='housing'){var list=[];homes().forEach(function(h){list.push({id:h.id,title:h.name,mark:h.known?'✓ ':'? ',lines:[h.known?'Propriedade adquirida.':'Preço: '+h.price+' G','Móveis adquiridos: '+h.furniture.filter(function(f){return f.owned;}).length+'/'+h.furniture.length]});h.furniture.forEach(function(f){list.push({id:h.id+':'+f.id,title:f.name,mark:f.owned?'✓ ':'? ',lines:[h.name,f.owned?('Total: '+f.quantity+' · Instalado: '+f.installed+' · Guardado: '+f.available):'Ainda não adquirido.']});});});return list;}
 return Array.from(catalog.keys()).map(function(id){var s=status(id);return {id:id,title:s.title,mark:s.state==='claimed'?'✓ ':s.state==='ready'?'! ':'',lines:[metrics[s.metric], 'Progresso: '+Math.min(s.target,s.progress)+' / '+s.target,s.state==='claimed'?'Troféu resgatado.':s.state==='ready'?'OK: resgatar recompensa.':'Em andamento.', 'Prêmio: '+s.gold+' G'+(s.item&&validId($dataItems,s.item)?' / '+s.quantity+' × '+$dataItems[s.item].name:'')]};});}
 function open(cat){SceneManager.push(cat?Scene_LuliCollectionList:Scene_LuliCollectionMenu);if(cat)SceneManager.prepareNextScene(cat);}
 PluginManager.registerCommand(NAME,'open',function(){open();});
 class Window_CollectionCategories extends Window_Command{makeCommandList(){var self=this;categories.forEach(function(c){self.addCommand(c[1],c[0],true);});this.addCommand('Voltar','cancel');}}
 class Scene_LuliCollectionMenu extends Scene_MenuBase{create(){super.create();evaluate();var w=Graphics.boxWidth,h=this.mainAreaHeight();this._list=new Window_CollectionCategories(new Rectangle(0,this.mainAreaTop(),w,h));this.addWindow(this._list);var self=this;categories.forEach(function(c){self._list.setHandler(c[0],function(){open(c[0]);});});this._list.setHandler('cancel',this.popScene.bind(this));}}
 class Window_CollectionDetail extends Window_Base{setEntry(row,category,message){this.contents.clear();this.resetFontSettings();this.contents.fontSize=20;var y=0,self=this,h=this.lineHeight();function line(t){if(y+h<=self.innerHeight)self.drawText(t,0,y,self.innerWidth);y+=h;}function wrap(t){var b='';String(t).split(/\s+/).forEach(function(w){var n=b?b+' '+w:w;if(b&&self.textWidth(n)>self.innerWidth){line(b);b=w;}else b=n;});if(b)line(b);}var label=categories.find(function(c){return c[0]===category;});var rows=entries(category);line((label?label[1]:'Coleções')+' | '+rows.filter(function(r){return r.mark==='✓ ';}).length+'/'+rows.length);if(row){wrap(row.title);row.lines.forEach(wrap);}else line('Selecione uma entrada.');if(message)wrap(message);}}
 class Window_CollectionList extends Window_Command{initialize(rect,cat){this.cat=cat;super.initialize(rect);}resetFontSettings(){super.resetFontSettings();if(this.contents)this.contents.fontSize=20;}makeCommandList(){var self=this;entries(this.cat).forEach(function(r){self.addCommand(r.mark+r.title,'entry',true,r.id);});this.addCommand('Voltar','cancel');}updateHelp(){if(this._helpWindow){var id=this.currentExt();this._helpWindow.setEntry(entries(this.cat).find(function(r){return r.id===id;}),this.cat);}}}
 class Scene_LuliCollectionList extends Scene_MenuBase{prepare(cat){this.cat=cat;}create(){super.create();var w=Graphics.boxWidth,y=this.mainAreaTop(),h=this.mainAreaHeight(),lw=Math.floor(w*.45);this._list=new Window_CollectionList(new Rectangle(0,y,lw,h),this.cat);this._detail=new Window_CollectionDetail(new Rectangle(lw,y,w-lw,h));this.addWindow(this._detail);this.addWindow(this._list);this._list.setHelpWindow(this._detail);this._list.setHandler('entry',this.action.bind(this));this._list.setHandler('cancel',this.popScene.bind(this));}action(){var id=this._list.currentExt(),message='';if(this.cat==='achievements'){var r=claim(id);message=r.reason;if(!r.ok)SoundManager.playBuzzer();}this._list.refresh();this._list.selectExt(id);this._list.activate();this._detail.setEntry(entries(this.cat).find(function(r){return r.id===id;}),this.cat,message);}}
 var add=Window_MenuCommand.prototype.addOriginalCommands;Window_MenuCommand.prototype.addOriginalCommands=function(){add.call(this);this.addCommand('Coleções','luliCollections',true);};
 var create=Scene_Menu.prototype.createCommandWindow;Scene_Menu.prototype.createCommandWindow=function(){create.call(this);this._commandWindow.setHandler('luliCollections',function(){open();});};
})();
