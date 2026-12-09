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
 * O direcional é de toque único; soltar o dedo para usar outro botão.
 * Desativar o tema ou HUD restaura o visual original correspondente.
 */
(function(){
 'use strict';
 var core=window.LuliEngine;
 if(!core||!core.abs)throw new Error('Luli_UI requer Luli_Core e Luli_ABS.');
 var p=PluginManager.parameters('Luli_UI');
 var theme=p.theme!=='false',hud=p.hud!=='false',padMode=p.touchPad||'auto';
 var palette={bg:'rgba(36,25,43,0.94)',surface:'#4a354e',border:'#b58d73',gold:'#f5d8a3',pink:'#edaccd',ink:'#fff5ed',muted:'#d9c9d9',hp:'#eb789b',mp:'#81b8e5',xp:'#dbba7c',track:'#362b40'};
 function touchPad(){return hud&&padMode!=='off'&&(typeof ConfigManager==='undefined'||ConfigManager.touchUI!==false)&&(padMode==='always'||(typeof Utils.isMobileDevice==='function'&&Utils.isMobileDevice()));}
 function inside(r,x,y){return !!r&&x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h;}
 function layout(w,h,pad,tracked){
  var m=10,compact=w<640,heroW=Math.min(268,Math.floor(w*(compact?0.57:0.44))),hero={x:m,y:m,w:heroW,h:108};
  var qw=Math.min(255,w-heroW-88),quest=tracked&&qw>=130?{x:w-62-qw,y:m,w:qw,h:66}:null;
  var size=Math.min(112,Math.floor((w-(pad?Math.min(176,Math.floor(w*0.4)):0)-36)/3)),sy=h-76;
  var slots=['basic','projectile','area'].map(function(k,i){return {k:k,x:w-m-(3-i)*size,y:sy,w:size-5,h:66};});
  var cell=Math.min(48,Math.floor(w*0.12)),x=m,y=h-m-3*cell;
  var dirs=pad?[{k:'up',d:8,x:x+cell,y:y,w:cell,h:cell},{k:'left',d:4,x:x,y:y+cell,w:cell,h:cell},{k:'right',d:6,x:x+2*cell,y:y+cell,w:cell,h:cell},{k:'down',d:2,x:x+cell,y:y+2*cell,w:cell,h:cell}]:[];
  var action=pad?{k:'interact',x:w-m-Math.min(112,size*2),y:sy-54,w:Math.min(112,size*2),h:46}:null;
  return {hero:hero,quest:quest,slots:slots,dirs:dirs,action:action};
 }
 function currentLayout(){var t=core.quests&&core.quests.tracked();return layout(Graphics.width,Graphics.height,touchPad(),!!t);}
 function hit(l,x,y){var list=l.slots.concat(l.dirs);if(l.action)list.push(l.action);for(var r of list)if(inside(r,x,y))return r;if(inside(l.hero,x,y)||inside(l.quest,x,y))return {k:'panel'};return null;}
 function ready(scene){return hud&&core.abs.hudVisible&&core.abs.hudVisible()&&scene&&scene.isActive()&&!SceneManager.isSceneChanging()&&$gamePlayer.canMove();}
 function capture(scene){return scene&&scene._luliUiCapture;}
 function pointer(scene){
  if(!ready(scene)){scene._luliUiCapture=null;return;}
  if(TouchInput.isTriggered())scene._luliUiCapture=hit(currentLayout(),TouchInput.x,TouchInput.y);
  else if(typeof TouchInput.isPressed==='function'&&!TouchInput.isPressed())scene._luliUiCapture=null;
 }
 function rect(b,x,y,w,h,c){if(w>0&&h>0)b.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h),c);}
 function text(b,t,x,y,w,h,size,c,align){b.fontSize=size;b.textColor=c||palette.ink;b.outlineColor='rgba(22,15,28,0.9)';b.outlineWidth=2;b.drawText(String(t),x,y,Math.max(1,w),h,align||'left');}
 function panel(b,r){rect(b,r.x,r.y,r.w,r.h,palette.bg);rect(b,r.x,r.y,r.w,2,palette.border);rect(b,r.x,r.y+r.h-1,r.w,1,palette.border);}
 function gauge(b,x,y,w,label,value,max,c){var fraction=max?Math.max(0,Math.min(1,value/max)):0;text(b,label,x,y-3,29,18,12,palette.muted);rect(b,x+30,y,w-30,12,palette.track);rect(b,x+30,y,(w-30)*fraction,12,c);text(b,value+'/'+max,x+30,y-4,w-30,20,12,palette.ink,'center');}
 function draw(b,a,s,info,keys,pet){
  var tracked=core.quests&&core.quests.tracked(),l=layout(Graphics.width,Graphics.height,touchPad(),!!tracked),r=l.hero,x=r.x+10,y=r.y,w=r.w-20;
  panel(b,r);text(b,a.name(),x,y+5,w-45,23,17,palette.ink);text(b,'Nv. '+a.level,x,y+5,w,23,14,palette.gold,'right');
  gauge(b,x,y+32,w,'HP',a.hp,a.mhp,palette.hp);gauge(b,x,y+50,w,'MP',a.mp,a.mmp,palette.mp);
  var max=a.isMaxLevel(),base=a.currentLevelExp(),required=a.nextLevelExp()-base,earned=a.currentExp()-base,frac=max?1:required>0?Math.max(0,Math.min(1,earned/required)):0;
  text(b,'EXP',x,y+65,29,18,11,palette.muted);rect(b,x+30,y+70,w-30,5,palette.track);rect(b,x+30,y+70,(w-30)*frac,5,palette.xp);
  var gold=String($gameParty.gold())+' G';text(b,pet?'Tóto · '+(s.petTarget?'Protegendo':'Vínc. '+(core.companion?core.companion.level():1)):'',x,y+80,w-68,23,13,palette.pink);text(b,gold,x,y+80,w,23,14,palette.gold,'right');
  if(l.quest){r=l.quest;panel(b,r);text(b,'MISSÃO ATIVA',r.x+9,r.y+3,r.w-18,18,11,palette.gold);text(b,tracked.title,r.x+9,r.y+20,r.w-18,21,15,palette.ink);var f=tracked.total?Math.min(1,tracked.count/tracked.total):0;rect(b,r.x+9,r.y+46,r.w-65,6,palette.track);rect(b,r.x+9,r.y+46,(r.w-65)*f,6,palette.xp);text(b,tracked.ready?'OK':tracked.count+'/'+tracked.total,r.x+r.w-51,r.y+37,43,22,13,palette.gold,'right');}
  for(var q of l.slots){var d=info(q.k,a),locked=!d.skill||a.level<d.level,cd=s.cd[q.k],cost=d.skill?a.skillMpCost(d.skill):0,low=a.mp<cost;panel(b,q);rect(b,q.x,q.y,q.w,2,locked?'#776977':palette.pink);if(cd>0)rect(b,q.x+2,q.y+q.h-5,(q.w-4)*Math.max(0,Math.min(1,1-cd/d.cd)),3,palette.xp);text(b,keys[q.k].label+' · '+({basic:'Ataque',projectile:'Projétil',area:'Área'}[q.k]),q.x+3,q.y+3,q.w-6,23,14,locked?palette.muted:palette.ink,'center');text(b,locked?(!d.skill?'Sem skill':'Nível '+d.level):cd>0?(cd/60).toFixed(1)+' s':low?'Sem MP':'Pronto',q.x+2,q.y+27,q.w-4,19,13,locked||low?palette.muted:palette.gold,'center');text(b,!locked&&cost?cost+' MP':'',q.x+2,q.y+46,q.w-4,15,11,palette.muted,'center');}
  var cap=capture(SceneManager._scene);for(var dir of l.dirs){panel(b,dir);if(cap&&cap.d===dir.d)rect(b,dir.x+3,dir.y+3,dir.w-6,dir.h-6,palette.surface);text(b,({8:'↑',4:'←',6:'→',2:'↓'}[dir.d]),dir.x,dir.y,dir.w,dir.h,25,palette.ink,'center');}
  if(l.action){panel(b,l.action);text(b,'Interagir',l.action.x,l.action.y,l.action.w,l.action.h,15,palette.gold,'center');}
  if(s.noticeT>0){var nw=Math.min(360,Graphics.width-20),ny=touchPad()?l.hero.y+l.hero.h+6:Graphics.height-112;panel(b,{x:(Graphics.width-nw)/2,y:ny,w:nw,h:28});text(b,s.notice,(Graphics.width-nw)/2+5,ny,nw-10,28,15,palette.gold,'center');}
 }
 core.ui={enabled:hud,layout:layout,hit:hit,touchPad:touchPad,draw:draw,slot:function(){var c=capture(SceneManager._scene);return c&&['basic','projectile','area'].indexOf(c.k)>=0?c:null;}};
 var update=Scene_Map.prototype.update;Scene_Map.prototype.update=function(){pointer(this);update.call(this);};
 var mapTouch=Scene_Map.prototype.processMapTouch;Scene_Map.prototype.processMapTouch=function(){if(ready(this)&&capture(this)){this._touchCount=0;$gameTemp.clearDestination();return;}mapTouch.call(this);};
 var direction=Game_Player.prototype.getInputDirection;Game_Player.prototype.getInputDirection=function(){var scene=SceneManager._scene,c=capture(scene);if(scene instanceof Scene_Map&&ready(scene)&&c&&c.d&&touchPad()&&typeof TouchInput.isPressed==='function'&&TouchInput.isPressed())return c.d;return direction.call(this);};
 var action=Game_Player.prototype.triggerButtonAction;Game_Player.prototype.triggerButtonAction=function(){var scene=SceneManager._scene,c=capture(scene);if(scene instanceof Scene_Map&&ready(scene)&&c&&c.k==='interact'&&TouchInput.isTriggered()&&!c.used){c.used=true;if(this.getOnOffVehicle())return true;this.checkEventTriggerHere([0]);if($gameMap.setupStartingEvent())return true;this.checkEventTriggerThere([0,1,2]);if($gameMap.setupStartingEvent())return true;}return action.call(this);};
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
