/*:
 * @target MZ
 * @plugindesc v0.9.1 - Identidade visual, HUD e controles de toque da Luli Engine.
 * @author Luli Engine
 * @param theme
 * @text Tema Frutália nas janelas
 * @type boolean
 * @default true
 * @param hud
 * @text HUD personalizado
 * @type boolean
 * @default true
 * @param touchPad
 * @text Controle direcional e interação
 * @type select
 * @option Automático (celular)
 * @value auto
 * @option Sempre (inclusive PC)
 * @value always
 * @option Desativado
 * @value off
 * @default auto
 * @help Carregue depois de Luli_ABS e dos módulos de gameplay.
 * A interface usa a resolução lógica do MZ. Em celular, mantenha em
 * paisagem e habilite Interface de toque nas opções do jogo.
 * Teclas J/K/L e controles nativos continuam funcionando.
 * O direcional e os botões de ação aceitam toques simultâneos.
 * Desativar o tema ou HUD restaura o visual original correspondente.
 */
(function(){
 'use strict';
 var core=window.LuliEngine;
 if(!core||!core.abs)throw new Error('Luli_UI requer Luli_Core e Luli_ABS.');
 var p=PluginManager.parameters('Luli_UI');
 var theme=p.theme!=='false',hud=p.hud!=='false',padMode=p.touchPad||'auto';
 var palette={bg:'rgba(36,25,43,0.94)',surface:'#4a354e',border:'#b58d73',gold:'#f5d8a3',pink:'#edaccd',ink:'#fff5ed',muted:'#d9c9d9',hp:'#eb789b',mp:'#81b8e5',xp:'#dbba7c',track:'#362b40'};
 function mobileDevice(){
  return (typeof Utils.isMobileDevice==='function'&&Utils.isMobileDevice())||
   (typeof navigator!=='undefined'&&navigator.maxTouchPoints>0&&typeof matchMedia==='function'&&matchMedia('(any-pointer: coarse)').matches);
 }
 function touchPad(){return hud&&padMode!=='off'&&(typeof ConfigManager==='undefined'||ConfigManager.touchUI!==false)&&(padMode==='always'||mobileDevice());}
 if(typeof Scene_Boot!=='undefined'){
  var resizeScreen=Scene_Boot.prototype.resizeScreen;
  Scene_Boot.prototype.resizeScreen=function(){
   resizeScreen.call(this);
   if(mobileDevice()&&!Utils.isNwjs()&&padMode!=='off'){
    Graphics.resize(Math.max(Graphics.width,Math.round(Graphics.height*16/9)),Graphics.height);
   }
  };
 }
 function inside(r,x,y){return !!r&&x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h;}
 function layout(w,h,pad,tracked){
  var m=10,compact=w<640,heroW=Math.min(268,Math.floor(w*(compact?0.57:0.44))),hero={x:m,y:m,w:heroW,h:108};
  var room=w-heroW-3*m,qw=Math.min(255,room>=130?room:w-2*m);
  var quest=tracked&&qw>=130?{x:w-m-qw,y:room>=130?64:hero.y+hero.h+m,w:qw,h:66}:null;
  var size=Math.min(112,Math.floor((w-36)/3)),sy=h-76;
  var slots=['basic','projectile','area'].map(function(k,i){return {k:k,x:w-m-(3-i)*size,y:sy,w:size-5,h:66};});
  var attack=Math.min(158,Math.floor(w*0.24),Math.floor(h*0.27)),skill=Math.floor(attack*0.66);
  var cell=Math.min(94,Math.floor(w*0.135),Math.floor(h*0.155)),x=m,y=h-m-3*cell;
  var dirs=pad?[{k:'up',d:8,x:x+cell,y:y,w:cell,h:cell},{k:'left',d:4,x:x,y:y+cell,w:cell,h:cell},{k:'right',d:6,x:x+2*cell,y:y+cell,w:cell,h:cell},{k:'down',d:2,x:x+cell,y:y+2*cell,w:cell,h:cell}]:[];
  var potions=[],fullscreen=null,center=null;
  if(pad){
   var bx=w-m-attack,by=h-m-attack,gap=10,actionW=Math.min(140,Math.floor(w*0.23)),actionH=Math.min(54,Math.floor(attack*0.54));
   slots=[{k:'basic',x:bx,y:by,w:attack,h:attack},
    {k:'projectile',x:w-m-2*skill-gap,y:by-gap-skill,w:skill,h:skill},
    {k:'area',x:w-m-skill,y:by-gap-skill,w:skill,h:skill}];
   var potionW=(actionW-gap)/2;
   potions=['hp','mp'].map((type,i)=>({k:type,x:bx-gap-actionW+i*(potionW+gap),y:h-m-actionH,w:potionW,h:actionH}));
   if(typeof document!=='undefined'&&!Utils.isNwjs()&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches){
    var menuEdge=w-(w-Graphics.boxWidth)/2;
    fullscreen={k:'fullscreen',x:menuEdge-116,y:m,w:52,h:44};
   }
   center={k:'pad',x:x+cell,y:y+cell,w:cell,h:cell};
  }
  return {hero:hero,quest:quest,slots:slots,dirs:dirs,potions:potions,fullscreen:fullscreen,center:center,pad:pad};
 }
 var mapNameWindowRect=Scene_Map.prototype.mapNameWindowRect;
 Scene_Map.prototype.mapNameWindowRect=function(){
  var rect=mapNameWindowRect.call(this);
  rect.width=Math.min(rect.width,Graphics.boxWidth);
  rect.x=Math.floor((Graphics.boxWidth-rect.width)/2);
  rect.y=Math.floor((Graphics.boxHeight-rect.height)/2);
  return rect;
 };
 function currentLayout(){var t=core.quests&&core.quests.tracked();return layout(Graphics.width,Graphics.height,touchPad(),!!t);}
 function hit(l,x,y){var list=l.slots.concat(l.dirs,l.potions);if(l.center)list.push(l.center);if(l.fullscreen)list.unshift(l.fullscreen);for(var r of list)if(inside(r,x,y))return r;if(inside(l.hero,x,y)||inside(l.quest,x,y))return {k:'panel'};return null;}
 function ready(scene){return hud&&core.abs.hudVisible&&core.abs.hudVisible()&&scene&&scene.isActive()&&!SceneManager.isSceneChanging()&&$gamePlayer.canMove();}
 function capture(scene){return scene&&scene._luliUiCapture;}
 var fingers=new Map(),pending=[];
 function clearFingers(){fingers.clear();pending.length=0;}
 function point(t){return {x:Graphics.pageToCanvasX(t.pageX),y:Graphics.pageToCanvasY(t.pageY)};}
 function nativeEvent(event,touches){
  return {changedTouches:touches,touches:Array.from(event.touches).filter(t=>!fingers.has(t.identifier)),preventDefault:()=>event.preventDefault()};
 }
 if(typeof TouchInput._onTouchStart==='function'){
  var touchStart=TouchInput._onTouchStart,touchMove=TouchInput._onTouchMove,touchEnd=TouchInput._onTouchEnd,touchCancel=TouchInput._onTouchCancel,blur=TouchInput._onLostFocus;
  TouchInput._onTouchStart=function(event){
   var scene=SceneManager._scene;
   if(!touchPad()||!(scene instanceof Scene_Map)||!ready(scene)){touchStart.call(this,event);return;}
   var l=currentLayout(),other=[];
   for(var t of event.changedTouches){
    var p=point(t),r=hit(l,p.x,p.y);
    if(!r&&!fingers.size){other.push(t);continue;}
    var direction=!!r&&(!!r.d||r.k==='pad')&&![...fingers.values()].some(f=>f.direction);
    fingers.set(t.identifier,{direction:direction,d:direction?r.d:0});
    if(r&&r.k==='fullscreen')toggleFullscreen();
    else if(r&&!direction&&r.k!=='panel'&&r.k!=='pad'&&!r.d)pending.push(r);
    scene._touchCount=0;
    $gameTemp.clearDestination();
    event.preventDefault();
   }
   if(other.length)touchStart.call(this,nativeEvent(event,other));
  };
  TouchInput._onTouchMove=function(event){
   var other=[],l=null;
   for(var t of event.changedTouches){
    var f=fingers.get(t.identifier);
    if(!f){other.push(t);continue;}
    if(!f.direction)continue;
    l=l||currentLayout();
    var p=point(t),r=hit(l,p.x,p.y);
    f.d=r&&r.d||0;
    event.preventDefault();
   }
   if(other.length)touchMove.call(this,nativeEvent(event,other));
  };
  TouchInput._onTouchEnd=function(event){
   var other=Array.from(event.changedTouches).filter(t=>!fingers.delete(t.identifier));
   if(other.length)touchEnd.call(this,nativeEvent(event,other));
  };
  TouchInput._onTouchCancel=function(event){
   clearFingers();
   touchCancel.call(this,event);
  };
  TouchInput._onLostFocus=function(){clearFingers();blur.call(this);};
 }
 function directionTouch(){
  for(var finger of fingers.values())if(finger.d)return finger.d;
  return 0;
 }
 function actionTouch(k){
  var index=pending.findIndex(r=>k?r.k===k:['basic','projectile','area','hp','mp'].includes(r.k));
  return index<0?null:pending.splice(index,1)[0];
 }
 function pointer(scene){
  if(!ready(scene)){scene._luliUiCapture=null;clearFingers();return;}
  if(TouchInput.isTriggered())scene._luliUiCapture=hit(currentLayout(),TouchInput.x,TouchInput.y);
  else if(typeof TouchInput.isPressed==='function'&&!TouchInput.isPressed())scene._luliUiCapture=null;
 }
 function rect(b,x,y,w,h,c){if(w>0&&h>0)b.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h),c);}
 function text(b,t,x,y,w,h,size,c,align){b.fontSize=size;b.textColor=c||palette.ink;b.outlineColor='rgba(22,15,28,0.9)';b.outlineWidth=2;b.drawText(String(t),x,y,Math.max(1,w),h,align||'left');}
 function panel(b,r){rect(b,r.x,r.y,r.w,r.h,palette.bg);rect(b,r.x,r.y,r.w,2,palette.border);rect(b,r.x,r.y+r.h-1,r.w,1,palette.border);}
 function control(b,r,radius,fill,edge){
  var c=b.context;
  c.save();
  c.beginPath();
  c.moveTo(r.x+radius,r.y);
  c.arcTo(r.x+r.w,r.y,r.x+r.w,r.y+r.h,radius);
  c.arcTo(r.x+r.w,r.y+r.h,r.x,r.y+r.h,radius);
  c.arcTo(r.x,r.y+r.h,r.x,r.y,radius);
  c.arcTo(r.x,r.y,r.x+r.w,r.y,radius);
  c.closePath();
  c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=2;c.stroke();}
  c.restore();b._baseTexture.update();
 }
 var moveArrows={8:'↑',4:'←',6:'→',2:'↓'};
 var actionNames={basic:'Ataque',projectile:'Projétil',area:'Área'};
 function magicIcon(b,r,muted){
  var c=b.context,size=r.w*.42;
  c.save();
  c.translate(r.x+r.w/2,r.y+r.h*.35);
  c.scale(size,size);
  c.fillStyle=muted?'#e59cc7':'#fff3fc';
  c.shadowColor='#ff36bb';c.shadowBlur=muted?5:12;
  c.beginPath();
  if(r.k==='projectile'){
   c.moveTo(-.56,.10);c.lineTo(-.31,-.07);c.lineTo(-.48,-.11);c.lineTo(.04,-.22);
   c.arc(.16,0,.25,-2.1,1.95);c.lineTo(-.54,.24);c.closePath();
  }else if(r.k==='area'){
   c.moveTo(-.52,.25);c.lineTo(-.27,.06);c.lineTo(-.4,-.22);c.lineTo(-.12,-.03);
   c.lineTo(0,-.44);c.lineTo(.12,-.03);c.lineTo(.4,-.22);c.lineTo(.27,.06);c.lineTo(.52,.25);c.closePath();
  }else{
   c.moveTo(0,-.55);c.quadraticCurveTo(.05,-.05,.55,0);c.quadraticCurveTo(.05,.05,0,.55);
   c.quadraticCurveTo(-.05,.05,-.55,0);c.quadraticCurveTo(-.05,-.05,0,-.55);c.closePath();
  }
  c.fill();c.restore();b._baseTexture.update();
 }
 function battleButton(b,r,locked,cd,max,low){
  var c=b.context,x=r.x+r.w/2,y=r.y+r.h/2;
  var fill=c.createLinearGradient(r.x,r.y,r.x,r.y+r.h);
  fill.addColorStop(0,locked?'rgba(91,53,76,.78)':'rgba(111,51,88,.91)');
  fill.addColorStop(1,'rgba(33,21,46,.88)');
  control(b,r,r.w/2,fill,locked?'#ba91ae':'#e5abd0');
  if(cd>0){
   c.save();c.beginPath();
   c.arc(x,y,r.w/2-5,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,1-cd/max));
   c.strokeStyle=palette.gold;c.lineWidth=3;c.stroke();c.restore();b._baseTexture.update();
  }
  magicIcon(b,r,locked||low);
  text(b,r.k==='basic'&&interactionTarget()?'Interagir':actionNames[r.k],r.x,r.y+r.h*.55,r.w,r.h*.25,Math.max(12,Math.floor(r.w*.17)),palette.ink,'center');
 }
 function gauge(b,x,y,w,label,value,max,c){var fraction=max?Math.max(0,Math.min(1,value/max)):0;text(b,label,x,y-3,29,18,12,palette.muted);rect(b,x+30,y,w-30,12,palette.track);rect(b,x+30,y,(w-30)*fraction,12,c);text(b,value+'/'+max,x+30,y-4,w-30,20,12,palette.ink,'center');}
 function draw(b,a,s,info,keys,pet){
  var tracked=core.quests&&core.quests.tracked(),l=layout(Graphics.width,Graphics.height,touchPad(),!!tracked),r=l.hero,x=r.x+10,y=r.y,w=r.w-20;
  if(l.pad)control(b,r,12,'rgba(39,25,47,.86)','#c59ab9');else panel(b,r);
  text(b,a.name(),x,y+5,w-45,23,17,palette.ink);text(b,'Nv. '+a.level,x,y+5,w,23,14,palette.gold,'right');
  gauge(b,x,y+32,w,'HP',a.hp,a.mhp,palette.hp);gauge(b,x,y+50,w,'MP',a.mp,a.mmp,palette.mp);
  var max=a.isMaxLevel(),base=a.currentLevelExp(),required=a.nextLevelExp()-base,earned=a.currentExp()-base,frac=max?1:required>0?Math.max(0,Math.min(1,earned/required)):0;
  text(b,'EXP',x,y+65,29,18,11,palette.muted);rect(b,x+30,y+70,w-30,5,palette.track);rect(b,x+30,y+70,(w-30)*frac,5,palette.xp);
  var gold=String($gameParty.gold())+' G';text(b,pet?'Tóto · '+(s.petTarget?'Protegendo':'Vínc. '+(core.companion?core.companion.level():1)):'',x,y+80,w-68,23,13,palette.pink);text(b,gold,x,y+80,w,23,14,palette.gold,'right');
  if(l.quest){r=l.quest;panel(b,r);text(b,'MISSÃO ACOMPANHADA',r.x+9,r.y+3,r.w-18,18,11,palette.gold);text(b,tracked.title,r.x+9,r.y+20,r.w-18,21,15,palette.ink);var f=tracked.total?Math.min(1,tracked.count/tracked.total):0;rect(b,r.x+9,r.y+46,r.w-65,6,palette.track);rect(b,r.x+9,r.y+46,(r.w-65)*f,6,palette.xp);text(b,tracked.ready?'OK':tracked.count+'/'+tracked.total,r.x+r.w-51,r.y+37,43,22,13,palette.gold,'right');}
  for(var q of l.slots){
   var d=info(q.k,a),locked=!d.skill||a.level<d.level,cd=s.cd[q.k],cost=d.skill?a.skillMpCost(d.skill):0,low=a.mp<cost;
   if(l.pad){
    battleButton(b,q,locked,cd,d.cd,low);
    var subtitle=locked?(d.skill?'Nv. '+d.level:'—'):low?'Sem MP':cd>0?(cd/60).toFixed(1)+' s':'';
    if(subtitle)text(b,subtitle,q.x,q.y+q.h*.76,q.w,q.h*.17,Math.max(10,Math.floor(q.w*.13)),palette.gold,'center');
    continue;
   }
   panel(b,q);rect(b,q.x,q.y,q.w,2,locked?'#776977':palette.pink);
   if(cd>0)rect(b,q.x+2,q.y+q.h-5,(q.w-4)*Math.max(0,Math.min(1,1-cd/d.cd)),3,palette.xp);
   text(b,keys[q.k].label+' · '+actionNames[q.k],q.x+3,q.y+3,q.w-6,23,14,locked?palette.muted:palette.ink,'center');
   text(b,locked?(!d.skill?'Sem skill':'Nível '+d.level):cd>0?(cd/60).toFixed(1)+' s':low?'Sem MP':'Pronto',q.x+2,q.y+27,q.w-4,19,13,locked||low?palette.muted:palette.gold,'center');
   text(b,!locked&&cost?cost+' MP':'',q.x+2,q.y+46,q.w-4,15,11,palette.muted,'center');
  }
  var cap=capture(SceneManager._scene),dirHeld=directionTouch()||(cap&&cap.d);
  if(l.center){
   var c=b.context,d=l.center.w,x0=l.center.x-d,y0=l.center.y-d;
   var outline=[[1,0],[2,0],[2,1],[3,1],[3,2],[2,2],[2,3],[1,3],[1,2],[0,2],[0,1],[1,1]];
   c.save();c.beginPath();c.moveTo(x0+d*1.5,y0);
   for(var i=1;i<=outline.length;i++){
    var corner=outline[i%outline.length],next=outline[(i+1)%outline.length];
    c.arcTo(x0+corner[0]*d,y0+corner[1]*d,x0+next[0]*d,y0+next[1]*d,Math.min(16,d*.22));
   }
   c.closePath();c.fillStyle='rgba(45,28,54,.76)';c.fill();c.strokeStyle='#c79cb4';c.lineWidth=2;c.stroke();c.restore();b._baseTexture.update();
  }
  for(var dir of l.dirs){
   if(dirHeld===dir.d)control(b,dir,10,'rgba(150,91,143,.72)');
   text(b,moveArrows[dir.d],dir.x,dir.y,dir.w,dir.h,Math.floor(dir.w*.57),palette.ink,'center');
  }
  for(var button of l.potions){
   var item=potion(button.k),n=item?$gameParty.numItems(item):0,usable=potionReady(a,button.k,n);
   control(b,button,button.h/3,'rgba(40,26,48,.80)',usable?'#b692b3':'#766579');
   var size=Math.min(28,button.w-10,button.h-16);
   if(item&&size>0){
    var atlas=ImageManager.loadSystem('IconSet'),iw=ImageManager.iconWidth,ih=ImageManager.iconHeight;
    var x=button.x+Math.floor((button.w-size)/2),y=button.y+2;
    b.paintOpacity=usable?255:150;
    if(atlas.isReady())b.blt(atlas,item.iconIndex%16*iw,Math.floor(item.iconIndex/16)*ih,iw,ih,x,y,size,size);
    b.paintOpacity=255;
   }
   var quantityH=Math.min(18,Math.max(12,button.h-size-2));
   text(b,n,button.x,button.y+button.h-quantityH,button.w,quantityH,Math.min(15,quantityH),usable?palette.ink:palette.muted,'center');
  }
  if(l.fullscreen){control(b,l.fullscreen,9,'rgba(40,26,48,.80)','#b692b3');text(b,'⛶',l.fullscreen.x,l.fullscreen.y,l.fullscreen.w,l.fullscreen.h,26,palette.ink,'center');}
  if(s.noticeT>0){var nw=Math.min(360,Graphics.width-20),ny=touchPad()?l.hero.y+l.hero.h+6:Graphics.height-112;panel(b,{x:(Graphics.width-nw)/2,y:ny,w:nw,h:28});text(b,s.notice,(Graphics.width-nw)/2+5,ny,nw-10,28,15,palette.gold,'center');}
 }
 function toggleFullscreen(){
  var element=document.documentElement,request=element.requestFullscreen||element.webkitRequestFullscreen;
  var exit=document.exitFullscreen||document.webkitExitFullscreen;
  var fallback=()=>window.alert('Para jogar sem a barra do navegador no iPhone, abra o jogo no Safari e use Adicionar à Tela de Início > Abrir como App da Web.');
  try{
   var active=document.fullscreenElement||document.webkitFullscreenElement;
   if(active&&!exit||!active&&!request){fallback();return;}
   Promise.resolve(active?exit.call(document):request.call(element)).catch(fallback);
  }catch(error){fallback();}
 }
 function potion(type){return $dataItems[type==='hp'?7:10];}
 function potionReady(a,type,n){return n>0&&(type==='hp'?a.hp<a.mhp:a.mp<a.mmp);}
 function usePotion(type,a){
  var item=potion(type);
  if(!item||!potionReady(a,type,$gameParty.numItems(item))||!a.canUse(item))return;
  var action=new Game_Action(a);action.setItemObject(item);
  if(!action.testApply(a))return;
  a.useItem(item);
  for(var n=0;n<action.numRepeats();n++)action.apply(a);
  action.applyGlobal();SoundManager.playUseItem();
 }
 function interactionTarget(){
  if(core.abs.hasBasicTarget())return false;
  var player=$gamePlayer,x=player.x,y=player.y,d=player.direction();
  var eligible=(event,triggers,normal)=>event.isNormalPriority()===normal&&event.isTriggerIn(triggers)&&event.list()&&event.list().length>1;
  if($gameMap.eventsXy(x,y).some(event=>eligible(event,[0],false)))return true;
  x=$gameMap.roundXWithDirection(x,d);y=$gameMap.roundYWithDirection(y,d);
  var there=event=>eligible(event,[0,1,2],true);
  if($gameMap.eventsXy(x,y).some(there))return true;
  return $gameMap.isCounter(x,y)&&$gameMap.eventsXy($gameMap.roundXWithDirection(x,d),$gameMap.roundYWithDirection(y,d)).some(there);
 }
 function interact(){
  if(!interactionTarget())return false;
  $gamePlayer.checkEventTriggerHere([0]);
  if(!$gameMap.setupStartingEvent()){
   $gamePlayer.checkEventTriggerThere([0,1,2]);$gameMap.setupStartingEvent();
  }
  return true;
 }
 core.ui={enabled:hud,interact:interact,usePotion:usePotion,layout:layout,hit:hit,touchPad:touchPad,draw:draw,
  takeAttack:function(){return actionTouch();},
  slot:function(){var c=capture(SceneManager._scene);return c&&['basic','projectile','area','hp','mp'].includes(c.k)?c:null;}};
 var update=Scene_Map.prototype.update;
 Scene_Map.prototype.update=function(){pointer(this);update.call(this);pending.length=0;};
 var terminate=Scene_Map.prototype.terminate;
 Scene_Map.prototype.terminate=function(){clearFingers();this._luliUiCapture=null;terminate.call(this);};
 var mapTouch=Scene_Map.prototype.processMapTouch;
 Scene_Map.prototype.processMapTouch=function(){if(ready(this)&&(fingers.size||capture(this))){this._touchCount=0;$gameTemp.clearDestination();return;}mapTouch.call(this);};
 var direction=Game_Player.prototype.getInputDirection;
 Game_Player.prototype.getInputDirection=function(){
  var scene=SceneManager._scene,c=capture(scene);
  if(scene instanceof Scene_Map&&ready(scene)&&touchPad()){
   var d=directionTouch();
   if(d)return d;
   if(c&&c.d&&TouchInput.isPressed&&TouchInput.isPressed())return c.d;
  }
  return direction.call(this);
 };
 if(theme&&typeof Window_Base!=='undefined'&&typeof Window_Base.prototype.loadWindowskin==='function'){
  Window_Base.prototype.loadWindowskin=function(){this.windowskin=ImageManager.loadSystem('Luli_Window');};
  ColorManager.loadWindowskin=function(){this._windowskin=ImageManager.loadSystem('Luli_Window');};
 }
 // Preserve all native and custom commands, handlers, saved menu selection.
 if(theme&&typeof Window_MenuCommand!=='undefined'){
  Window_MenuCommand.prototype.itemTextAlign=function(){return 'left';};
  var names={item:'Inventário',skill:'Habilidades',equip:'Equipamentos',status:'Personagens',formation:'Grupo',options:'Configurações',save:'Salvar',gameEnd:'Sair'};
  var make=Window_MenuCommand.prototype.makeCommandList;Window_MenuCommand.prototype.makeCommandList=function(){make.call(this);for(var c of this._list)if(names[c.symbol])c.name=names[c.symbol];};
 }
})();
