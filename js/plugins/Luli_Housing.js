/*:
 * @target MZ
 * @plugindesc v0.9.0 - Decoração por categorias, quantidades e espaços fixos.
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_Core
 * @param properties
 * @text Catálogo de propriedades
 * @type struct<LuliProperty>[]
 * @default []
 * @param furniture
 * @text Catálogo de decoração
 * @type struct<LuliFurniture>[]
 * @default []
 * @command broker
 * @text Abrir imobiliária
 * @command shop
 * @text Abrir loja de decoração
 * @arg property
 * @text ID da propriedade
 * @type string
 * @default casa
 * @command decorate
 * @text Decorar propriedade
 * @arg property
 * @text ID da propriedade
 * @type string
 * @default casa
 * @command enter
 * @text Entrar na propriedade comprada
 * @arg property
 * @type string
 * @default casa
 * @command bank
 * @text Abrir cofre do guarda-roupa
 * @command rest
 * @text Descansar até o amanhecer
 * @help Configure propriedades e móveis nos parâmetros. IDs únicos e estáveis.
 * Para cada móvel, crie um evento no mapa da casa com a nota:
 * <Luli Furniture: casa,planta>
 * Página 1 vazia, abaixo dos personagens, atravessar ligado.
 * Página 2 com interruptor local A, imagem e prioridade adequada.
 * O plugin controla A. Não use esse interruptor para outra finalidade.
 * Use apenas um evento por móvel e propriedade. O comando Decorar deve
 * estar no mapa da propriedade. O comando Entrar verifica a posse.
 * Use um evento de transferência comum para sair da casa.
 * Móveis comprados ficam guardados mesmo após serem retirados do mapa.
 * Não é necessário criar itens no banco de dados para os móveis.
 * NOVO: <Luli Slot: casa,sofa,3,2> (nota do evento).
 * Posição do evento = canto inferior esquerdo da área reservada.
 * Mesmas páginas 1 e 2 (A), porém ambas sem imagem. Na página 2,
 * movimento fixo; o plugin define imagem, prioridade e colisão.
 * No catálogo: espaço=sofa, imagem=!$Sofa, largura=3, altura=2.
 * Imagem estática repetida em 3 colunas x 4 linhas de quadros.
 * Modelos do mesmo espaço se substituem; os anteriores ficam guardados.
 * A máscara de colisão opcional usa 1 (bloqueia) e 0 (livre),
 * linhas de cima para baixo separadas por /, ex.: 000/111.
 * Se vazia: todos os tiles bloqueiam quando Colisão = sim.
 * Não posicione espaços sobre corredores, outros espaços ou eventos.
 * Móveis antigos continuam funcionando sem novos campos.
 * NOVO 0.9.0: <Luli Slot: casa,banco_01,banco,1,1>
 * O terceiro campo é a categoria. Cada espaço possui um ID único.
 * No catálogo, informe categoria=banco e deixe slot vazio para novos modelos.
 * Compre várias unidades; cada instalação consome uma unidade disponível.
 * Ao guardar ou substituir, a unidade anterior retorna ao estoque.
 * O campo slot em modelos com categoria serve APENAS para migrar um
 * móvel previamente instalado (ID do novo espaço de destino).
 * A quantidade total por modelo/propriedade é limitada a 99.
 * A categoria é livre; use o mesmo ID no catálogo e na nota do evento.
 */
/*~struct~LuliProperty:
 * @param id
 * @text ID estável
 * @type string
 * @default casa
 * @param name
 * @text Nome
 * @type string
 * @default Primeira casa
 * @param price
 * @text Preço (G)
 * @type number
 * @min 1
 * @default 3000
 * @param mapId
 * @text Mapa da propriedade
 * @type number
 * @min 1
 * @default 8
 * @param x
 * @text Entrada X
 * @type number
 * @min 0
 * @default 6
 * @param y
 * @text Entrada Y
 * @type number
 * @min 0
 * @default 7
 */
/*~struct~LuliFurniture:
 * @param id
 * @text ID estável
 * @type string
 * @default planta
 * @param property
 * @text ID da propriedade
 * @type string
 * @default casa
 * @param name
 * @text Nome
 * @type string
 * @default Planta
 * @param price
 * @text Preço (G)
 * @type number
 * @min 1
 * @default 120
 * @param category
 * @text Categoria compartilhada
 * @type string
 * @default
 * @param slot
 * @text Espaço legado / destino da migração
 * @type string
 * @default
 * @param image
 * @text Imagem de evento (novo)
 * @type file
 * @dir img/characters/
 * @default
 * @param width
 * @text Largura em tiles
 * @type number
 * @min 1
 * @max 16
 * @default 1
 * @param height
 * @text Altura em tiles
 * @type number
 * @min 1
 * @max 16
 * @default 1
 * @param solid
 * @text Colisão
 * @type boolean
 * @default true
 * @param mask
 * @text Máscara de colisão (opcional)
 * @type string
 * @default
 */
(function(){
 'use strict';
 var NAME='Luli_Housing',core=window.LuliEngine;
 if(!core)throw new Error(NAME+' requer Luli_Core.');
 var p=PluginManager.parameters(NAME),properties=new Map(),furniture=new Map();
 function id(v){v=String(v||'').trim();return /^[a-zA-Z0-9_-]{1,48}$/.test(v)&&['__proto__','constructor','prototype'].indexOf(v)<0?v:'';}
 function int(v,min,max){var n=Number(v);return Number.isInteger(n)&&n>=min&&n<=max?n:null;}
 function rows(raw){try{var a=JSON.parse(raw||'[]');if(a&&typeof a==='object'&&!Array.isArray(a)){console.warn(NAME+' catálogo com registro único; recuperando como lista.');a=[a];}return Array.isArray(a)?a.map(function(v){try{return typeof v==='string'?JSON.parse(v):v;}catch(e){return null;}}).filter(Boolean):[];}catch(e){console.error(NAME,e);return [];}}
 rows(p.properties).forEach(function(r){var k=id(r.id),price=int(r.price,1,99999999),mapId=int(r.mapId,1,999),x=int(r.x,0,999),y=int(r.y,0,999);if(!k||properties.has(k)||price===null||mapId===null||x===null||y===null){console.warn(NAME+' propriedade inválida',r);return;}properties.set(k,{id:k,name:String(r.name||k).slice(0,64),price:price,mapId:mapId,x:x,y:y});});
 properties.set('corazon_pequena',{id:'corazon_pequena',name:'Casa Pequena',price:6000,mapId:30,x:9,y:13});
 properties.set('corazon_grande',{id:'corazon_grande',name:'Casa Grande',price:25000,mapId:31,x:10,y:25});
 rows(p.furniture).forEach(function(r){var k=id(r.id),prop=id(r.property),price=int(r.price,1,99999999);if(!k||!properties.has(prop)||price===null||furniture.has(prop+':'+k)){console.warn(NAME+' móvel inválido',r);return;}var category=id(r.category),slot=id(r.slot),image=String(r.image||''),w=int(r.width||1,1,16),h=int(r.height||1,1,16),solid=String(r.solid)!=='false',mask=String(r.mask||'').trim();
 if((r.category&&!category)||(r.slot&&!slot)||((slot||category)&&(!/^!\$[^/\\]+$/.test(image)||w===null||h===null|| (mask&&(mask.split('/').length!==h||!mask.split('/').every(function(line){return line.length===w&&/^[01]+$/.test(line);})))))) {console.warn(NAME+' espaço/imagem/máscara inválidos',r);return;}
 furniture.set(prop+':'+k,{id:k,property:prop,name:String(r.name||k).slice(0,64),price:price,category:category,slot:slot,image:image,width:w,height:h,solid:solid,mask:mask?mask.split('/'):null});});
 const corazonHomes=['corazon_pequena','corazon_grande'];
 for(const f of Array.from(furniture.values())){
  if(f.property!=='casa'||!f.category)continue;
  for(const property of corazonHomes)furniture.set(property+':'+f.id,{...f,property});
 }
 function stockProperty(prop){return corazonHomes.includes(prop)?'casa':prop;}
 function data(){var d=core.data();if(!d.housing||typeof d.housing!=='object')d.housing={};var h=d.housing;h.owned=h.owned||{};h.furniture=h.furniture||{};h.placed=h.placed||{};h.quantities=h.quantities||{};h.assignments=h.assignments||{};
 // Lazy, idempotent migration. Keep legacy booleans for other plugins/achievements.
 furniture.forEach(function(f,k){if(!f.category||stockProperty(f.property)!==f.property||Object.prototype.hasOwnProperty.call(h.quantities,k))return;h.quantities[k]=h.furniture[k]===true?1:0;if(h.quantities[k]&&h.placed[k]&&f.slot&&!h.assignments[f.property+':'+f.slot])h.assignments[f.property+':'+f.slot]=f.id;h.placed[k]=false;});return h;}
 function owned(k){return data().owned[k]===true;}
 function quantity(prop,k){var h=data(),f=furniture.get(prop+':'+k);return f&&f.category?Math.max(0,Math.min(99,Number(h.quantities[stockProperty(prop)+':'+k])||0)):(h.furniture[prop+':'+k]===true?1:0);}
 function installedCount(prop,k){var h=data(),f=furniture.get(prop+':'+k);return f&&f.category?Object.keys(h.assignments).filter(function(s){return s.indexOf(prop+':')===0&&h.assignments[s]===k;}).length:(h.placed[prop+':'+k]&&h.furniture[prop+':'+k]===true?1:0);}
 function available(prop,k){const stock=stockProperty(prop);const homes=stock==='casa'&&furniture.get('casa:'+k)?.category?['casa',...corazonHomes]:[prop];return Math.max(0,quantity(prop,k)-homes.reduce((total,home)=>total+installedCount(home,k),0));}
 function hasFurniture(prop,k){return quantity(prop,k)>0;}
 function placed(prop,k){return installedCount(prop,k)>0;}
 function fail(reason){return {ok:false,reason:reason};}
 function ok(reason){return {ok:true,reason:reason};}
 function validProperty(prop){return prop&&$dataMapInfos[prop.mapId];}
 function buyProperty(k){var prop=properties.get(k);if(!validProperty(prop))return fail('Propriedade inválida.');if(owned(k))return fail('Esta propriedade já é sua.');if($gameParty.gold()<prop.price)return fail('Faltam '+(prop.price-$gameParty.gold())+' G.');$gameParty.loseGold(prop.price);data().owned[k]=true;core.emit('propertyBought',{propertyId:k,gold:prop.price});return ok('Parabéns! '+prop.name+' agora é sua.');}
 function canBuyFurniture(prop){return owned(prop)||(stockProperty(prop)==='casa'&&$gameMap.mapId()===28);}
 function buyFurniture(prop,k,amount){var f=furniture.get(prop+':'+k);if(!f||!validProperty(properties.get(prop)))return fail('Decoração inválida.');if(!canBuyFurniture(prop))return fail('Compre a propriedade primeiro.');var n=int(amount===undefined?1:amount,1,99);if(!n)return fail('Quantidade inválida.');if(!f.category&&(n!==1||hasFurniture(prop,k)))return fail('Você já possui esta decoração ou a quantidade é inválida.');if(quantity(prop,k)+n>99)return fail('Limite de 99 unidades deste modelo.');var cost=f.price*n;if($gameParty.gold()<cost)return fail('Faltam '+(cost-$gameParty.gold())+' G.');var h=data(),key=stockProperty(prop)+':'+k,old=quantity(prop,k);$gameParty.loseGold(cost);h.furniture[key]=true;if(f.category)h.quantities[key]=old+n;core.emit('furnitureBought',{propertyId:prop,furnitureId:k,gold:cost,quantity:n});return ok(n+' × '+f.name+' adquirido(s).');}
 function tag(e){var note=String(e.event().note||''),m=note.match(/<Luli Slot:\s*([\w-]+)\s*,\s*([\w-]+)\s*,\s*([\w-]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*>/i);if(m){var w=int(m[4],1,16),h=int(m[5],1,16);return id(m[1])&&id(m[2])&&id(m[3])&&w&&h?{prop:m[1],key:m[2],category:m[3],modern:true,width:w,height:h}:null;}m=note.match(/<Luli Slot:\s*([\w-]+)\s*,\s*([\w-]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*>/i);if(m){var w=int(m[3],1,16),h=int(m[4],1,16);return w&&h?{prop:m[1],key:m[2],modern:true,width:w,height:h}:null;}m=note.match(/<Luli Furniture:\s*([\w-]+)\s*,\s*([\w-]+)\s*>/i);return m?{prop:m[1],key:m[2],modern:false}:null;}
 function slots(prop,k,modern){return $gameMap.events().filter(function(e){var t=tag(e);return t&&t.prop===prop&&t.key===k&&t.modern===modern&&!e._erased;});}
 function slotList(prop){var home=properties.get(prop);if(!home||$gameMap.mapId()!==home.mapId)return [];return $gameMap.events().filter(function(e){var t=tag(e);return t&&t.prop===prop&&t.category&&!e._erased;}).map(function(e){var t=tag(e);return {id:t.key,category:t.category,width:t.width,height:t.height,name:e.event().name,eventId:e.eventId(),model:data().assignments[prop+':'+t.key]||'',valid:slots(prop,t.key,true).length===1};});}
 function fits(f,t){return !!(f&&t&&f.category===t.category&&f.width<=t.width&&f.height<=t.height);}
 function active(t){if(!t||!t.modern||!owned(t.prop))return null;if(t.category){var k=data().assignments[t.prop+':'+t.key],f=furniture.get(t.prop+':'+k);return fits(f,t)&&hasFurniture(t.prop,k)?f:null;}return listFurniture(t.prop).find(function(f){return !f.category&&f.slot===t.key&&f.width<=t.width&&f.height<=t.height&&placed(t.prop,f.id);})||null;}
 function install(prop,slot,k){var home=properties.get(prop),events=home&&$gameMap.mapId()===home.mapId?slots(prop,slot,true):[];if(!home||!owned(prop))return fail('Compre a propriedade primeiro.');if(events.length!==1)return fail('Configure exatamente um espaço dentro da casa.');var ev=events[0],t=tag(ev),h=data(),key=prop+':'+slot,old=h.assignments[key];if(!t.category)return fail('Espaço não usa categorias.');if(!k){if(!old)return fail('O espaço já está vazio.');delete h.assignments[key];syncMap();core.emit('furnitureChanged',{propertyId:prop,furnitureId:old,slotId:slot,placed:false});return ok('Mobília guardada.');}var f=furniture.get(prop+':'+k);if(!fits(f,t)||!$gameMap.isValid(ev.x+f.width-1,ev.y-f.height+1))return fail('Categoria ou tamanho incompatível.');if(old===k)return fail('Este modelo já está instalado aqui.');if(available(prop,k)<1)return fail('Nenhuma unidade guardada.');var people=[$gamePlayer].concat($gamePlayer.followers().visibleFollowers());if(people.some(function(a){return blocks(ev,f,a.x,a.y);}))return fail('Afaste Luli e Tóto do espaço.');h.assignments[key]=k;syncMap();if(old)core.emit('furnitureChanged',{propertyId:prop,furnitureId:old,slotId:slot,placed:false});core.emit('furnitureChanged',{propertyId:prop,furnitureId:k,slotId:slot,placed:true});return ok(f.name+' instalado.'+(old?' O anterior foi guardado.':''));}
 function footprint(e,f,x,y){var dx=x-e.x,dy=y-(e.y-f.height+1);return dx>=0&&dx<f.width&&dy>=0&&dy<f.height;}
 function blocks(e,f,x,y){return f.solid&&footprint(e,f,x,y)&&(!f.mask||f.mask[y-(e.y-f.height+1)][x-e.x]==='1');}
 function model(e){var t=tag(e);if(!t||!t.modern||e._erased||e._mapId!==$gameMap.mapId())return null;var home=properties.get(t.prop);return home&&home.mapId===e._mapId&&(!t.category||slots(t.prop,t.key,true).length===1)?active(t):null;}
 function apply(e){var t=tag(e);if(!t||!t.modern||e._erased)return;var f=model(e);if(!f){e.setImage('',0);e.setPriorityType(0);e.setThrough(true);return;}e.setImage(f.image,0);e.setPriorityType(f.solid?1:0);e.setThrough(!f.solid);e.setWalkAnime(false);e.setStepAnime(false);e.setDirectionFix(true);e.setPattern(1);e._moveType=0;}
 function syncMap(){var map=$gameMap.mapId(),changed=false;$gameMap.events().forEach(function(e){var t=tag(e);if(!t||e._erased)return;var prop=properties.get(t.prop);if(!prop||prop.mapId!==map||(!t.modern&&!furniture.has(t.prop+':'+t.key)))return;var key=[map,e.eventId(),'A'],v=t.modern?!!model(e):owned(t.prop)&&placed(t.prop,t.key);if($gameSelfSwitches.value(key)!==v){$gameSelfSwitches.setValue(key,v);changed=true;}});if(changed)$gameMap.refresh();$gameMap.events().forEach(apply);}
 function toggle(prop,k){var home=properties.get(prop),f=furniture.get(prop+':'+k);if(f&&f.category)return fail('Escolha um espaço específico.');if(!home||!f||!owned(prop)||!hasFurniture(prop,k))return fail('Adquira esta decoração primeiro.');if($gameMap.mapId()!==home.mapId)return fail('Decore dentro da propriedade.');var events=slots(prop,f.slot||k,!!f.slot);if(events.length!==1)return fail('Configure exatamente um espaço para este móvel.');var ev=events[0],put=!placed(prop,k),t=tag(ev);if(f.slot&&(f.width>t.width||f.height>t.height||!$gameMap.isValid(ev.x+f.width-1,ev.y-f.height+1)))return fail('O móvel não cabe no espaço configurado.');
 var people=[$gamePlayer].concat($gamePlayer.followers().visibleFollowers());if(put&&people.some(function(a){return f.slot?blocks(ev,f,a.x,a.y):a.pos(ev.x,ev.y);}))return fail('Afaste Luli e Tóto do espaço.');
 if(put&&f.slot)listFurniture(prop).forEach(function(other){if(other.slot===f.slot&&other.id!==k&&placed(prop,other.id)){data().placed[prop+':'+other.id]=false;core.emit('furnitureChanged',{propertyId:prop,furnitureId:other.id,placed:false});}});
 data().placed[prop+':'+k]=put;syncMap();core.emit('furnitureChanged',{propertyId:prop,furnitureId:k,placed:put});return ok(f.name+(put?' colocado.':' guardado.'));}
 // One real event, virtual occupied cells. Leave event triggers at the anchor.
 var pageSettings=Game_Event.prototype.setupPageSettings;Game_Event.prototype.setupPageSettings=function(){pageSettings.call(this);apply(this);};
 var screenX=Game_Event.prototype.screenX;Game_Event.prototype.screenX=function(){var x=screenX.call(this),f=model(this);return f?x+(f.width-1)*$gameMap.tileWidth()/2:x;};
 var eventsNt=Game_Map.prototype.eventsXyNt;Game_Map.prototype.eventsXyNt=function(x,y){var result=eventsNt.call(this,x,y).filter(function(e){var t=tag(e);return !t||!t.modern;});this.events().forEach(function(e){var f=model(e);if(f&&blocks(e,f,x,y))result.push(e);});return result;};
 if(typeof Scene_Map.prototype.onMapLoaded==='function'){var loaded=Scene_Map.prototype.onMapLoaded;Scene_Map.prototype.onMapLoaded=function(){loaded.call(this);syncMap();};}
 function enter(k){var prop=properties.get(k);if(!validProperty(prop)||!owned(k))return fail('Compre a propriedade antes de entrar.');if($gamePlayer.isTransferring())return fail('Transferência em andamento.');$gameTemp.clearDestination();$gamePlayer.reserveTransfer(prop.mapId,prop.x,prop.y,2,0);return ok('Entrando em '+prop.name+'.');}
 function listFurniture(k){return Array.from(furniture.values()).filter(function(f){return f.property===k;});}
 function vault(){return Math.max(0,Math.floor(Number(data().vaultGold)||0));}
 function vaultLimit(deposit){
  var gold=$gameParty.gold(),stored=vault(),max=$gameParty.maxGold();
  return deposit?Math.min(gold,max-stored):Math.min(stored,max-gold);
 }
 function moveVault(deposit,amount){
  if((!owned('casa')&&$gameMap.mapId()!==23&&!corazonHomes.some(key=>owned(key)&&properties.get(key).mapId===$gameMap.mapId()))||!Number.isInteger(amount)||amount<1||amount>vaultLimit(deposit))return false;
  if(deposit)$gameParty.loseGold(amount);else $gameParty.gainGold(amount);
  data().vaultGold=vault()+(deposit?amount:-amount);
  return true;
 }
 function ownsCurrentHome(){
  return ['casa',...corazonHomes].some(key=>properties.get(key)?.mapId===$gameMap.mapId()&&owned(key));
 }
 function rest(){
  if(!ownsCurrentHome())return;
  var h=data();
  h.nightsRested=(Number(h.nightsRested)||0)+1;
  var members=$gameParty.allMembers();
  if(core.companion&&core.companion.atHome())members=members.concat($gameActors.actor(2));
  members.forEach(function(actor){actor.recoverAll();});
  if(corazonHomes.some(key=>properties.get(key).mapId===$gameMap.mapId()))h.corazonRested=true;
  core.setSafe();
  core.emit('overnightRest');
 }
 function releaseFrutalia(){
  const h=data(), property=properties.get('casa'), save=core.data();
  if(property&&save.safe?.map===property.mapId)save.safe={map:23,x:16,y:35};
  for(const key of Object.keys(h.assignments))if(key.startsWith('casa:'))delete h.assignments[key];
  for(const key of Object.keys(h.placed))if(key.startsWith('casa:'))delete h.placed[key];
  h.owned.casa=false;

 }
 function hasHome(){return ['casa','corazon_pequena','corazon_grande'].some(owned);}
 function buyCorazon(key,trade){
  if($gameMap.mapId()!==23||!['corazon_pequena','corazon_grande'].includes(key))return 'Compra indisponível.';
  const prop=properties.get(key);
  if(!validProperty(prop))return 'Imóvel indisponível.';
  if(owned(key))return 'Esta casa já é sua.';
  if(trade&&!owned('casa'))return 'Você não tem casa em Frutália para trocar.';
  const cost=prop.price-(trade?3000:0);
  if($gameParty.gold()<cost)return 'Faltam '+(cost-$gameParty.gold())+' G na bolsa.';
  $gameParty.loseGold(cost);
  if(trade)releaseFrutalia();
  data().owned[key]=true;
  core.emit('propertyBought',{propertyId:key,gold:cost});
  return 'A chave da '+prop.name+' é sua!';
 }
 function sellFrutalia(){
  if($gameMap.mapId()!==23||!owned('casa'))return 'Não há casa de Frutália para vender.';
  const price=3000;
  if($gameParty.gold()+price>$gameParty.maxGold())return 'Não há espaço na bolsa para receber o ouro.';
  releaseFrutalia();
  $gameParty.gainGold(price);
  return 'Venda concluída. Você recebeu 3.000 G.';
 }
 function corazonCare(key){
  const h=data();
  if(key==='rest')return h.corazonRested?1:0;
  return Math.max(0,...corazonHomes.filter(owned).map(prop=>{
   const categories=new Set(Object.keys(h.assignments).filter(slot=>slot.startsWith(prop+':')).map(slot=>furniture.get(prop+':'+h.assignments[slot])?.category));
   if(key==='decor')return Number(categories.has('Tapete'))+Number(categories.has('quadro')||categories.has('quadro_grande'));
   return categories.has(key)?1:0;
  }));
 }
 core.housing={corazonCare,ownsCurrentHome,hasHome,buyCorazon,sellFrutalia:sellFrutalia,openCorazonBank:function(){if($gameMap.mapId()===23)SceneManager.push(Scene_HomeVault);},data:data,owned:owned,hasFurniture:hasFurniture,placed:placed,quantity:quantity,installedCount:installedCount,available:available,slots:slotList,install:install,buyProperty:buyProperty,buyFurniture:buyFurniture,toggle:toggle,enter:enter,syncMap:syncMap,properties:function(){return Array.from(properties.values());},furniture:listFurniture};
 var setup=Game_Map.prototype.setup;Game_Map.prototype.setup=function(mapId){setup.call(this,mapId);syncMap();};
 function open(mode,k){SceneManager.push(Scene_LuliHousing);SceneManager.prepareNextScene(mode,k);}
 PluginManager.registerCommand(NAME,'broker',function(){open('broker','');});
 PluginManager.registerCommand(NAME,'shop',function(a){open('shop',a.property);});
 PluginManager.registerCommand(NAME,'decorate',function(a){open('decorate',a.property);});
 PluginManager.registerCommand(NAME,'enter',function(a){var r=enter(a.property);if(r.ok)this.setWaitMode('transfer');else{$gameMessage.add(r.reason);this.setWaitMode('message');}});
 PluginManager.registerCommand(NAME,'rest',rest);
 PluginManager.registerCommand(NAME,'bank',function(){
  var f=model($gameMap.event(this.eventId()));
  if(f&&f.category==='armario')SceneManager.push(Scene_HomeVault);
 });
 class Window_VaultOptions extends Window_Command{
  maxCols(){return 2;}
  itemHeight(){return 56;}
  makeCommandList(){
   if(this.depositMode==null){
    this.addCommand('Depositar','deposit',vaultLimit(true)>0);
    this.addCommand('Sacar','withdraw',vaultLimit(false)>0);
   }else{
    const limit=vaultLimit(this.depositMode);
    const action=this.depositMode?'Depositar':'Sacar';
    for(const amount of [100,500,1000]){
     this.addCommand(action+' '+(amount===1000?'1.000':amount)+' G','quickTransfer',amount<=limit,amount);
    }
    this.addCommand('Outro valor','customAmount',limit>0);
   }
   this.addCommand('Voltar','cancel');
  }
 }
 class Scene_HomeVault extends Scene_MenuBase{
  create(){
   super.create();
   this.createHelpWindow();
   var rect=new Rectangle(0,this.mainAreaTop(),Graphics.boxWidth,this.mainAreaHeight());
   this._options=new Window_VaultOptions(rect);
   this._options.setHandler('quickTransfer',()=>{
    if(moveVault(this._options.depositMode,this._options.currentExt()))SoundManager.playShop();
    else SoundManager.playBuzzer();
    this.showOptions();
   });
   this._options.setHandler('deposit',()=>this.selectOperation(true));
   this._options.setHandler('withdraw',()=>this.selectOperation(false));
   this._options.setHandler('customAmount',()=>this.chooseAmount(this._options.depositMode));
   this._options.setHandler('cancel',()=>{
    if(this._options.depositMode==null)this.popScene();
    else this.selectOperation(null);
   });
   this.addWindow(this._options);
   var number=this._number=new Window_ShopNumber(rect);
   number.maxDigits=function(){return Math.max(2,String(this._max).length);};
   number.drawCurrentItemName=()=>number.drawText(this._deposit?'Guardar ouro':'Retirar ouro',0,number.itemNameY(),number.multiplicationSignX());
   number.setHandler('ok',()=>{if(moveVault(this._deposit,number.number()))SoundManager.playShop();else SoundManager.playBuzzer();this.showOptions();});
   number.setHandler('cancel',()=>this.showOptions());
   this.addWindow(number);
   this.showOptions();
  }
  selectOperation(deposit){
   this._options.depositMode=deposit;
   this._options.select(0);
   this.showOptions();
  }
  chooseAmount(deposit){
   this._deposit=deposit;
   this._options.hide();
   this._number.setup(null,vaultLimit(deposit),1);
   this._number.setCurrencyUnit(TextManager.currencyUnit);
   this._number.show();
   this._number.activate();
  }
  showOptions(){
   this._number.hide();
   this._number.deactivate();
   this._options.refresh();
   this._options.show();
   this._options.activate();
   this._helpWindow.setText('\\C[6]Na bolsa\\C[0]  '+$gameParty.gold().toLocaleString('pt-BR')+' G\n\\C[6]Guardado no armário\\C[0]  '+vault().toLocaleString('pt-BR')+' G');
  }
 }
 var categoryLabels={banco:'Bancos',mesa:'Mesas',quadro:'Quadros',quadro_grande:'Quadros grandes',acessorio_quarto:'Acessórios do quarto',acessorio_entrada:'Acessórios da entrada',armario:'Guarda-roupas',prateleira:'Prateleiras',cama_pet:'Caminhas pet',sofa:'Sofás',pelucia:'Pelúcias',tapete:'Tapetes'};
 function label(k){return Object.prototype.hasOwnProperty.call(categoryLabels,k)?categoryLabels[k]:k.replace(/_/g,' ');}
 class Window_HousingCommands extends Window_Command{
  initialize(rect,scene){this.owner=scene;super.initialize(rect);}
  resetFontSettings(){super.resetFontSettings();if(this.contents)this.contents.fontSize=20;}
  makeCommandList(){var self=this;this.owner.entries().forEach(function(r){self.addCommand(r.name,r.symbol,r.enabled,r);});}
  select(i){super.select(i);if(this.owner&&this.owner._list===this)this.owner.preview();}
 }
 class Window_HousingInfo extends Window_Base{
  showStatus(title,detail,f){this._previewToken=(this._previewToken||0)+1;var token=this._previewToken;this.contents.clear();this.resetFontSettings();this.contents.fontSize=20;var hasPic=f&&f.image&&typeof ImageManager.loadCharacter==='function'&&typeof this.contents.blt==='function',width=this.innerWidth-(hasPic?144:0);this.drawText(title+'  |  Saldo: '+$gameParty.gold()+' G',0,0,width);var self=this,y=this.lineHeight(),line='';String(detail||'').split(/\s+/).forEach(function(w){var t=line?line+' '+w:w;if(line&&self.textWidth(t)>width){if(y+self.lineHeight()<=self.innerHeight)self.drawText(line,0,y,width);y+=self.lineHeight();line=w;}else line=t;});if(line&&y+this.lineHeight()<=this.innerHeight)this.drawText(line,0,y,width);
   if(hasPic){var bmp=ImageManager.loadCharacter(f.image);bmp.addLoadListener(function(){if(self._previewToken!==token||!self.contents||!bmp.width||!bmp.height)return;var sw=bmp.width/3,sh=bmp.height/4,scale=Math.min(1,132/sw,(self.innerHeight-4)/sh);self.contents.blt(bmp,sw,0,sw,sh,self.innerWidth-138+(132-sw*scale)/2,(self.innerHeight-sh*scale)/2,sw*scale,sh*scale);});}
  }
 }
 class Scene_LuliHousing extends Scene_MenuBase{
  prepare(mode,k){this.mode=mode;this.prop=k;this.view='root';this.cat='';this.slot='';this.product='';this.amount=1;}
  entries(){var a=[],self=this,prop=this.prop,home=this.mode==='shop'?canBuyFurniture(prop):owned(prop),all=listFurniture(prop);function add(name,symbol,enabled,f,detail){a.push({name:name,symbol:symbol,enabled:enabled!==false,f:f,detail:detail});}function stats(f){return 'Total '+quantity(prop,f.id)+' · instalado '+installedCount(prop,f.id)+' · guardado '+available(prop,f.id);}
   if(this.mode==='broker'){properties.forEach(function(h){if(corazonHomes.includes(h.id))return;add((owned(h.id)?'Entrar: ':'Comprar: ')+h.name+(owned(h.id)?'':' — '+h.price+' G'),(owned(h.id)?'enter:':'buy:')+h.id,true);});}
   else if(this.view==='root'){
    if(this.mode==='shop'){Array.from(new Set(all.filter(f=>f.category).map(f=>f.category))).forEach(function(c){add('Categoria: '+label(c),'cat:'+c,home);});}
    else{slotList(prop).forEach(function(t){var f=furniture.get(prop+':'+t.model);add(t.name.replace(/^Espaço:\s*/, '')+' — '+(f?f.name:'Vazio'),'slot:'+t.id,home&&t.valid,f,'Categoria: '+label(t.category)+' · '+t.width+'×'+t.height);});}
    all.filter(f=>!f.category).forEach(function(f){var has=hasFurniture(prop,f.id);add(self.mode==='shop'?f.name+(has?' — Adquirido':' — '+f.price+' G'):(placed(prop,f.id)?'Guardar: ':'Colocar: ')+f.name,'f:'+f.id,home&&(self.mode==='shop'?!has:has),f);});
   }else if(this.view==='category'){all.filter(f=>f.category===self.cat).forEach(function(f){add(f.name+' — '+f.price+' G · '+stats(f),'product:'+f.id,home&&quantity(prop,f.id)<99&&$gameParty.gold()>=f.price,f,stats(f));});}
   else if(this.view==='quantity'){var f=furniture.get(prop+':'+this.product);if(f){var max=Math.max(0,Math.min(99-quantity(prop,f.id),Math.floor($gameParty.gold()/f.price))),n=this.amount;add('Quantidade: '+n+' (aumentar 1)','plus',n<max,f,stats(f));add('Diminuir 1','minus',n>1,f);add('Aumentar 10','plus10',n<max,f);add('Diminuir 10','minus10',n>1,f);add('Comprar '+n+' × '+f.name+' — '+(n*f.price)+' G','confirm',n>=1&&n<=max,f,stats(f));}}
   else if(this.view==='slot'){var t=slotList(prop).find(s=>s.id===self.slot);if(t){var current=furniture.get(prop+':'+t.model);add('Guardar mobília instalada','store',!!current,current);all.filter(f=>fits(f,t)).forEach(function(f){add(f.name+' — '+stats(f)+(t.model===f.id?' [Aqui]':''),'install:'+f.id,t.model!==f.id&&available(prop,f.id)>0,f,stats(f));});}}
   add('Voltar','cancel',true);return a;}
  create(){super.create();var w=Graphics.boxWidth,y=this.mainAreaTop(),h=this.mainAreaHeight(),ih=Math.min(156,Math.floor(h*.35));this._title=this.mode==='broker'?'Imobiliária':this.mode==='shop'?'Loja de decoração':'Decoração da casa';this._info=new Window_HousingInfo(new Rectangle(0,y,w,ih));this._list=new Window_HousingCommands(new Rectangle(0,y+ih,w,h-ih),this);this.addWindow(this._info);this.addWindow(this._list);this.bindHandlers();this.preview();}
  preview(message){if(!this._info||!this._list)return;var r=this._list._list[this._list.index?this._list.index():this._list._index],e=r&&r.ext;this._info.showStatus(this._title,message||(e&&e.detail)||(e&&e.f?e.f.name+' · '+e.f.width+'×'+e.f.height+' tiles':'Selecione uma opção.'),e&&e.f);}
  redraw(message,keep){var i=keep?(this._list.index?this._list.index():this._list._index):0;this._list.refresh();this.bindHandlers();this._list.select(Math.max(0,Math.min(i,this._list._list.length-1)));this._list.activate();this.preview(message);}
  bindHandlers(){var self=this;this.entries().forEach(function(r){self._list.setHandler(r.symbol,function(){self.choose(r.symbol);});});}
  choose(symbol){var prop=this.prop,k=symbol.split(':')[1],r=null,keep=false;
   if(symbol==='cancel'){if(this.view==='root'){this.popScene();return;}this.view=this.view==='quantity'?'category':'root';}
   else if(symbol.indexOf('buy:')===0){r=buyProperty(k);keep=true;}
   else if(symbol.indexOf('enter:')===0){r=enter(k);if(r.ok){this.popScene();return;}}
   else if(symbol.indexOf('f:')===0){r=this.mode==='shop'?buyFurniture(prop,k):toggle(prop,k);keep=true;}
   else if(symbol.indexOf('cat:')===0){this.cat=k;this.view='category';}
   else if(symbol.indexOf('product:')===0){this.product=k;this.amount=1;this.view='quantity';}
   else if(symbol.indexOf('slot:')===0){this.slot=k;this.view='slot';}
   else if(symbol==='store'){r=install(prop,this.slot,'');keep=true;}
   else if(symbol.indexOf('install:')===0){r=install(prop,this.slot,k);keep=true;}
   else if(symbol==='confirm'){r=buyFurniture(prop,this.product,this.amount);if(r.ok)this.view='category';}
   else if(['plus','minus','plus10','minus10'].indexOf(symbol)>=0){var f=furniture.get(prop+':'+this.product),max=Math.max(1,Math.min(99-quantity(prop,f.id),Math.floor($gameParty.gold()/f.price)));this.amount=Math.max(1,Math.min(max,this.amount+({plus:1,minus:-1,plus10:10,minus10:-10})[symbol]));keep=true;}
   if(r&&!r.ok)SoundManager.playBuzzer();this.redraw(r&&r.reason,keep);
  }
 }
})();
