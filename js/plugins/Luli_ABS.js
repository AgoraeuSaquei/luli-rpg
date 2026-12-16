/*:
 * @target MZ
 * @plugindesc v0.9.1 - Luli ABS: combate no mapa, magias, Tóto, HUD e recompensas.
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_Core
 * @orderAfter Luli_Spawn
 * @param petSkill
 * @text Habilidade de mordida
 * @type skill
 * @default 4
 * @param enabled
 * @text Ativo ao iniciar
 * @type boolean
 * @default true
 * @param petActor
 * @text Ator de Tóto
 * @type actor
 * @default 0
 * @param basicSkill
 * @text Habilidade de ataque básico (0 = ataque nativo)
 * @type skill
 * @default 0
 * @param projectileSkill
 * @text Habilidade de projétil
 * @type skill
 * @default 0
 * @param areaSkill
 * @text Habilidade de área
 * @type skill
 * @default 0
 * @param projectileLevel
 * @text Nível do projétil
 * @type number
 * @min 1
 * @default 3
 * @param areaLevel
 * @text Nível da área
 * @type number
 * @min 1
 * @default 5
 * @param basicKey
 * @text Tecla ataque
 * @type string
 * @default J
 * @param projectileKey
 * @text Tecla projétil
 * @type string
 * @default K
 * @param areaKey
 * @text Tecla área
 * @type string
 * @default L
 * @param basicCooldown
 * @text Recarga ataque (frames)
 * @type number
 * @min 1
 * @default 30
 * @param projectileCooldown
 * @text Recarga projétil (frames)
 * @type number
 * @min 1
 * @default 120
 * @param areaCooldown
 * @text Recarga área (frames)
 * @type number
 * @min 1
 * @default 480
 * @param projectileRange
 * @text Alcance projétil (tiles)
 * @type number
 * @min 1
 * @default 6
 * @param areaRange
 * @text Raio da área (tiles)
 * @type number
 * @min 1
 * @default 2
 * @param petCooldown
 * @text Intervalo mordida (frames)
 * @type number
 * @min 1
 * @default 60
 * @param petRange
 * @text Distância máxima de Tóto (tiles)
 * @type number
 * @min 2
 * @default 6
 * @param petAssist
 * @text Tóto ajuda também quando Luli ataca
 * @type boolean
 * @default true
 * @param petAnimation
 * @text Animação da mordida
 * @type animation
 * @default 0
 * @param enemyAnimation
 * @text Animação padrão do ataque inimigo
 * @type animation
 * @default 0
 * @param invulnerability
 * @text Invulnerabilidade de Luli (frames)
 * @type number
 * @min 0
 * @default 45
 * @param hud
 * @text Exibir HUD e controles de toque
 * @type boolean
 * @default true
 * @param gameOver
 * @text Game Over ao zerar HP
 * @type boolean
 * @default false
 * @command enable
 * @text Ativar combate
 * @command disable
 * @text Desativar combate
 * @command resetEnemy
 * @text Restaurar inimigo
 * @arg eventId
 * @text ID do evento (0 = este evento)
 * @type number
 * @min 0
 * @default 0
 * @command petEnabled
 * @text Ativar/desativar IA de Tóto
 * @arg value
 * @type boolean
 * @default true
 * @help
 * Luli_ABS.js - Alpha 0.2.0 (RPG Maker MZ).
 * Instale com este nome em js/plugins e ative no gerenciador.
 * O líder do grupo é o herói. Tóto deve ser um ator seguidor visível.
 * Teclas J/K/L; mantenha Z/Enter e X/Esc para funções nativas.
 * Eventos inimigos: comentário na primeira página <ABS Enemy: 1>
 * Tags opcionais: <ABS Aggro: 5> <ABS Range: 1> <ABS Cooldown: 90>
 * <ABS Passive> <ABS Switch: A> (A padrão; NONE = volta ao revisitar)
 * <ABS Animation: 0> <ABS Speed: 3>. Notas do evento também aceitas,
 * mas comentários na página são recomendados. Página 2: self switch A,
 * sem tag nem gráfico, prioridade abaixo do personagem.
 * Habilidades: dano HP, alvo inimigo, ocasião Sempre, sem efeitos extras.
 * Magias são aprendidas pelo líder quando atinge os níveis configurados.
 * Combate pausa em eventos, mensagens, menus e fora do mapa.
 * HP parcial não é salvo; respawn temporizado e derrotas permanentes são salvos.
 * <ABS Respawn: 30> <ABS SpawnRadius: 2> <ABS Leash: 8>.
 * Respawn temporizado ignora Switch; use uma página de inimigo sem condição de morte.
 * Não combina com outros ABS. Ver guia para detalhes.
 */
(() => {
  'use strict';
  const NAME = 'Luli_ABS';
  const core=window.LuliEngine; if(!core||!core.spawn)throw new Error('Luli_ABS requer Luli_Core e Luli_Spawn.');
  const p = PluginManager.parameters(NAME);
  const num = (k, d, min=0) => Math.max(min, Math.floor(Number(p[k] || d) || 0));
  const bool = (k,d) => p[k] == null || p[k] === '' ? d : p[k] === 'true';
  const cfg = {enabled:bool('enabled',true),pet:num('petActor',0), basic:num('basicSkill',0), projectile:num('projectileSkill',0), area:num('areaSkill',0), pl:num('projectileLevel',3,1), al:num('areaLevel',5,1), bc:num('basicCooldown',30,1), pc:num('projectileCooldown',120,1), ac:num('areaCooldown',480,1), pr:num('projectileRange',6,1), ar:num('areaRange',2,1), tc:num('petCooldown',60,1), tr:num('petRange',6,2), assist:bool('petAssist',true), pa:num('petAnimation',0), ea:num('enemyAnimation',0), inv:num('invulnerability',45), hud:bool('hud',true), over:bool('gameOver',false),petSkill:num('petSkill',4)};
  const slots = ['basic','projectile','area'];
  const keys = {};
  // Do not steal native confirm, cancel, movement, or another plugin's binding.
  for (const [i,k] of slots.entries()) {
    const raw = String(p[k+'Key'] || ['J','K','L'][i]).trim().toUpperCase();
    const key = /^[A-Z0-9]$/.test(raw) ? raw : ['J','K','L'][i];
    const code = key.charCodeAt(0), sym='luliAbs_'+k;
    if (Input.keyMapper[code] && Input.keyMapper[code] !== sym) {
      console.warn(NAME+': tecla '+key+' já utilizada; escolha outra. Toque no HUD continua disponível.');
      keys[k]={label:'—',sym};
    } else { Input.keyMapper[code]=sym; keys[k]={label:key,sym}; }
  }
  let rt=null;
  const hero=()=> $gameParty.leader();
  const enabled=()=> !!$gameSystem && ($gameSystem._luliAbsEnabled == null ? cfg.enabled : $gameSystem._luliAbsEnabled);
  const petEnabled=()=> $gameSystem._luliAbsPetEnabled !== false;
  const state=()=> {
    if (!rt || rt.map!==$gameMap || rt.id!==$gameMap.mapId()) rt={map:$gameMap,id:$gameMap.mapId(), enemies:new Map(), shots:[], fx:[], cd:{basic:0,projectile:0,area:0}, inv:0, petTarget:0, petReturn:false, petCd:0, petStuck:0, petLast:'', controlled:null, petThrough:true, notice:'',noticeT:0, running:false};
    return rt;
  };
  const mapSetup=Game_Map.prototype.setup;
  Game_Map.prototype.setup=function(id){releasePet();rt=null;mapSetup.call(this,id);};
  function deltaX(a,b){return $gameMap.deltaX(a.x,b.x);}
  function deltaY(a,b){return $gameMap.deltaY(a.y,b.y);}
  function dist(a,b){return Math.abs(deltaX(a,b))+Math.abs(deltaY(a,b));}
  function radius(a,b){return Math.hypot(deltaX(a,b),deltaY(a,b));}
  function step(x,y,d){return {x:$gameMap.roundXWithDirection(x,d),y:$gameMap.roundYWithDirection(y,d)};}
  const reverse=d=>10-d;
  function wall(x,y,d){const n=step(x,y,d);return !$gameMap.isValid(n.x,n.y)||!$gameMap.isPassable(x,y,d)||!$gameMap.isPassable(n.x,n.y,reverse(d));}
  function tag(text,name){const m=text.match(new RegExp('<ABS\\s+'+name+'(?:\\s*:\\s*([^>]+))?\\s*>','i'));return m ? (m[1]===undefined?true:m[1].trim()) : null;}
  function settings(ev){
    if(ev._erased||!ev.page()) return null;
    const comments=ev.list().filter(c=>c.code===108||c.code===408).map(c=>c.parameters[0]).join('\n');
    const note=ev.event().note||'';
    // Page comment tags take precedence; note tags are only active on first page.
    const t=comments+'\n'+(ev._pageIndex===0?note:'');
    const id=Number(tag(t,'Enemy')); if(!id||!$dataEnemies[id]) return null;
    const n=(k,d,min=0)=>{const v=tag(t,k);return v===null||v===true||!Number.isFinite(Number(v))?d:Math.max(min,Math.floor(Number(v)));};
    const raw=String(tag(t,'Switch')||'A').toUpperCase();
    return {id,aggro:n('Aggro',5),range:n('Range',1,1),cd:n('Cooldown',90,1),passive:tag(t,'Passive')!==null,sw:/^[ABCD]$/.test(raw)?raw:(raw==='NONE'?'': 'A'),anim:n('Animation',cfg.ea),speed:n('Speed',3,1),respawn:n('Respawn',0),spawnRadius:n('SpawnRadius',0),leash:n('Leash',8,1)};
  }
  function enemyDefinition(ev){
    const pages=ev.event().pages||[];
    return pages.some((page,i)=>{const t=(page.list||[]).filter(c=>c.code===108||c.code===408).map(c=>c.parameters[0]).join("\n")+"\n"+(i===0?(ev.event().note||""):"");const id=Number(tag(t,"Enemy"));return id>0&&!!$dataEnemies[id];});
  }
  function scan(s){
    for(const ev of $gameMap.events()){
      const id=ev.eventId(), old=s.enemies.get(id), page=ev._pageIndex;
      if(old&&old.event===ev&&old.page===page&&!old.dead){if(ev._erased) s.enemies.delete(id);continue;}
      s.enemies.delete(id);const c=settings(ev);if(!c)continue;
      if(!c.respawn&&c.sw&&$gameSelfSwitches.value([s.id,id,c.sw])){ev.erase();continue;}
      if(core.spawn.pending(s.id,id)){ev.erase();continue;}
      s.enemies.set(id,{event:ev,page,c,b:new Game_Enemy(c.id,0,0),cd:0,aggro:false,dead:false,home:{x:ev.x,y:ev.y},returning:false});
    }
  }
  function live(s){return [...s.enemies.values()].filter(e=>!e.dead&&!e.event._erased&&e.event._pageIndex===e.page&&e.b.isAlive());}
  function isReady(){return enabled()&&hero()&&hero().isAlive()&& !$gameMap.isEventRunning()&&!$gameMessage.isBusy()&&!$gamePlayer.isTransferring()&&!$gamePlayer.isInVehicle()&&!$gameParty.inBattle()&&SceneManager._scene instanceof Scene_Map;}
  function notice(s,t,duration=100){s.notice=t;s.noticeT=duration;}
  function anim(ch,id){if(id>0&&$dataAnimations[id])$gameTemp.requestAnimation([ch],id);}
  function skillAnim(actor,skill){return skill.animationId<0?actor.attackAnimationId1():skill.animationId;}
  function addFx(s,type,ch,text,color){s.fx.push({type,x:ch.x,y:ch.y,t: type==='area'?20:36,max:type==='area'?20:36,text,color});}
  function learn(a){if(cfg.projectile&&$dataSkills[cfg.projectile]&&a.level>=cfg.pl&&!a.isLearnedSkill(cfg.projectile))a.learnSkill(cfg.projectile);if(cfg.area&&$dataSkills[cfg.area]&&a.level>=cfg.al&&!a.isLearnedSkill(cfg.area))a.learnSkill(cfg.area);}
  function reward(s,e){
    if(e.dead)return;e.dead=true;
    const ev=e.event;const a=hero(), old=a.level;
    const {x,y}=ev;
    if(e.c.respawn){core.spawn.schedule(s.id,ev.eventId(),e.c.respawn,e.c.spawnRadius,e.page);ev.erase();}
    else if(e.c.sw){$gameSelfSwitches.setValue([s.id,ev.eventId(),e.c.sw],true);ev.refresh();if(ev._pageIndex===e.page)ev.erase();}
    else ev.erase();
    if(core.bosses?.defeated(e,s))return;
    const {exp,gold,drops}=core.award(e.b,{mapId:s.id,eventId:ev.eventId(),enemyId:e.c.id});
    learn(a);
    const gains=[exp>0?'+'+exp+' EXP':'',gold>0?'+'+gold+' G':''].filter(Boolean).join('  ·  ');
    const level=a.level>old?'Nível '+a.level+'!':'';
    if(gains||level)notice(s,[level,gains].filter(Boolean).join('  ·  '),150);
    const questDrops=[...new Set(drops.filter(({id,name})=>{
      const item=$dataItems[id];
      return item&&item.itypeId===2&&item.name===name;
    }).map(item=>item.name))];
    if(gains||questDrops.length)s.fx.push({type:'reward',x,y,t:questDrops.length?150:90,max:questDrops.length?150:90,text:gains,questDrops,color:'#ffe3ab'});
    if(s.petTarget===ev.eventId()){s.petTarget=0;s.petReturn=true;}
  }
  function targetPet(s,e){if(cfg.pet&&petEnabled()&&e&&!e.dead&&!e.returning&&dist(e.event,$gamePlayer)<=cfg.tr){s.petTarget=e.event.eventId();s.petReturn=false;s.petStuck=0;}}
  function damage(s,e,a,skill,isPet=false){
    if(e.dead||!e.b.isAlive()||e.returning)return;
    let value=0, crit=false;
    if(skill){
      const action=new Game_Action(a);action.setSkill(skill.id);
      if(Math.random()>=action.itemHit(e.b)||Math.random()<action.itemEva(e.b)){addFx(s,'text',e.event,'Errou','#eeeeee');return;}
      crit=Math.random()<action.itemCri(e.b);value=Math.max(0,action.makeDamageValue(e.b,crit));
      if(!Number.isFinite(value))value=0;
      anim(e.event,isPet&&cfg.pa?cfg.pa:skillAnim(a,skill));
    } else {value=Math.max(1,Math.round(a.atk*1.4-e.b.def*0.5));anim(e.event,cfg.pa);}
    if(isPet&&core.companion&&value>0){value=Math.round(value*core.companion.bonus());}
    value=core.bosses?.damage(s,e,value,message=>addFx(s,'text',e.event,message,'#ffe3ab'))??value;
    e.b.gainHp(-value);e.aggro=true;
    if(isPet&&core.companion&&value>0&&!e.b.isDead()){const stun=core.companion.bark();if(stun){e.stun=stun;addFx(s,'text',e.event,'Latido!','#f9d786');}}
    addFx(s,'text',e.event,(crit?'CRIT! ':'')+String(value),isPet?'#f9d786':'#ffffff');
    if(e.b.isDead())reward(s,e);else if(!isPet&&cfg.assist)targetPet(s,e);
    return value>0&&!e.b.isDead();
  }
  function slotInfo(k,a){const id=k==='basic'?(cfg.basic||a.attackSkillId()):cfg[k];return {skill:$dataSkills[id],level:k==='basic'?1:k==='projectile'?cfg.pl:cfg.al,cd:k==='basic'?cfg.bc:k==='projectile'?cfg.pc:cfg.ac};}
  function enemyAt(s,x,y){return live(s).find(e=>e.event.pos(x,y));}
  function areaTiles(origin){const seen=new Set([origin.x+','+origin.y]), queue=[{x:origin.x,y:origin.y}];for(let i=0;i<queue.length;i++){const at=queue[i];for(const d of [2,4,6,8]){if(wall(at.x,at.y,d))continue;const n=step(at.x,at.y,d),key=n.x+','+n.y;if(radius(origin,n)>cfg.ar||seen.has(key))continue;seen.add(key);queue.push(n);}}return seen;}
  function solidEvent(s,x,y){return $gameMap.eventsXyNt(x,y).some(e=>e.isNormalPriority()&&!e._erased&&!live(s).some(q=>q.event===e));}
  function projectileRay(dx,dy){
    const length=Math.hypot(dx,dy),vx=dx/length,vy=dy/length;
    const xStride=vx?1/Math.abs(vx):Infinity,yStride=vy?1/Math.abs(vy):Infinity;
    const xDirection=vx>0?6:4,yDirection=vy>0?2:8;
    const crossings=[];
    let tx=xStride/2,ty=yStride/2;
    while(Math.min(tx,ty)<=cfg.pr){
      if(Math.abs(tx-ty)<1e-8){
        crossings.push({distance:tx,directions:[xDirection,yDirection]});
        tx+=xStride;ty+=yStride;
      }else if(tx<ty){
        crossings.push({distance:tx,directions:[xDirection]});tx+=xStride;
      }else{
        crossings.push({distance:ty,directions:[yDirection]});ty+=yStride;
      }
    }
    return {vx,vy,crossings,index:0,frames:0,offsetX:0,offsetY:0};
  }
  function projectileCrossing(s,x,y,directions){
    const first=directions[0];
    if(wall(x,y,first))return null;
    let next=step(x,y,first);
    if(directions.length===2){
      const second=directions[1],side=step(x,y,second);
      // A diagonal corner is open only when both approaches are open.
      if(wall(x,y,second)||wall(next.x,next.y,second)||wall(side.x,side.y,first)||
          solidEvent(s,next.x,next.y)||solidEvent(s,side.x,side.y))return null;
      next=step(next.x,next.y,second);
    }
    return solidEvent(s,next.x,next.y)?null:next;
  }
  function assistedProjectile(s,ch,d){
    const horizontal=d===4||d===6,sign=d===4||d===8?-1:1;
    const targets=live(s).map(e=>{
      const dx=deltaX(e.event,ch),dy=deltaY(e.event,ch);
      return {event:e.event,dx,dy,forward:(horizontal?dx:dy)*sign,lateral:Math.abs(horizontal?dy:dx)};
    }).filter(t=>t.forward>0&&t.lateral<=1&&Math.hypot(t.dx,t.dy)<=cfg.pr);
    targets.sort((a,b)=>a.lateral-b.lateral||a.forward-b.forward);
    for(const target of targets){
      const ray=projectileRay(target.dx,target.dy);
      let point=ch;
      for(const crossing of ray.crossings){
        point=projectileCrossing(s,point.x,point.y,crossing.directions);
        if(!point)break;
        if(target.event.pos(point.x,point.y))return target.lateral?ray:null;
        if(enemyAt(s,point.x,point.y))break;
      }
    }
    return null;
  }
  function cast(s,k,fromTouch=false,clickedEnemy=null){
    const a=hero();if(!a||!isReady())return;const q=slotInfo(k,a),skill=q.skill;
    if(!skill){notice(s,'Configure a habilidade no plugin.');return;}
    if(a.level<q.level){notice(s,'Desbloqueia no nível '+q.level);return;}
    if(s.cd[k]>0)return;
    if(skill.damage.type!==1||![1,2,3,4,5,6].includes(skill.scope)){notice(s,'Habilidade precisa causar dano HP em inimigo.');return;}
    // Occasion 1 (battle only) is accepted because this is a map battle.
    if(!a.canMove()||a.isSkillSealed(skill.id)||a.isSkillTypeSealed(skill.stypeId)||!a.isSkillWtypeOk(skill)||!a.canPaySkillCost(skill)||skill.occasion===2||skill.occasion===3){notice(s,'Habilidade indisponível / MP insuficiente.');return;}
    a.paySkillCost(skill);s.cd[k]=q.cd;
    const ch=$gamePlayer,d=ch.direction(),next=step(ch.x,ch.y,d);
    if(k==='basic'){
      const e=clickedEnemy||(!wall(ch.x,ch.y,d)&&enemyAt(s,next.x,next.y))||enemyAt(s,ch.x,ch.y);
      if(e)damage(s,e,a,skill);else addFx(s,'slash',next,'','#ffdfa6');
    }else if(k==='projectile'){
      const ray=fromTouch?assistedProjectile(s,ch,d):null;
      s.shots.push({x:ch.x,y:ch.y,d,remaining:cfg.pr,phase:0,actor:a.actorId(),skill:skill.id,ray});
    }else{
      addFx(s,'area',ch,'','#f1a1ff');
      const reachable=areaTiles(ch);
      for(const e of live(s)){
        if(reachable.has(e.event.x+','+e.event.y)&&damage(s,e,a,skill)){
          e.stun=Math.max(e.stun||0,60);
        }
      }
    }
  }
  function pushEnemy(s,e,d){
    const ev=e.event, next=step(ev.x,ev.y,d);
    if(/<Luli Boss:/i.test(ev.event().note)||wall(ev.x,ev.y,d)||$gamePlayer.pos(next.x,next.y)||
       enemyAt(s,next.x,next.y)||solidEvent(s,next.x,next.y)||ev.isMoveRouteForcing())return;
    const facing=ev.direction();
    ev.moveStraight(d);
    ev.setDirection(facing);
  }
  function projectileHit(s,shot){
    const e=enemyAt(s,shot.x,shot.y);
    if(!e)return false;
    const a=$gameActors.actor(shot.actor),skill=$dataSkills[shot.skill];
    addFx(s,'prismImpact',e.event,'','#ff9fe4');
    if(a&&a===hero()&&skill&&damage(s,e,a,skill)){
      const direction=shot.ray&&Math.abs(shot.ray.vx)>=Math.abs(shot.ray.vy)
        ? (shot.ray.vx>0?6:4) : shot.ray ? (shot.ray.vy>0?2:8) : shot.d;
      pushEnemy(s,e,direction);
    }
    shot.remaining=0;
    return true;
  }
  function updateAssistedProjectile(s,shot){
    const ray=shot.ray,distance=Math.min(++ray.frames/6,cfg.pr);
    for(;ray.index<ray.crossings.length;ray.index++){
      const crossing=ray.crossings[ray.index];
      if(crossing.distance>distance)break;
      const next=projectileCrossing(s,shot.x,shot.y,crossing.directions);
      if(!next){shot.remaining=0;return;}
      ray.offsetX+=$gameMap.deltaX(next.x,shot.x);
      ray.offsetY+=$gameMap.deltaY(next.y,shot.y);
      shot.x=next.x;shot.y=next.y;
      if(projectileHit(s,shot))return;
    }
    shot.remaining=cfg.pr-distance;
  }
  function updateShots(s){for(const shot of s.shots){
    if(shot.remaining<=0)continue;
    if(shot.ray){updateAssistedProjectile(s,shot);continue;}
    if(wall(shot.x,shot.y,shot.d)){shot.remaining=0;continue;}if(++shot.phase<6)continue;shot.phase=0;
    if(wall(shot.x,shot.y,shot.d)){shot.remaining=0;continue;}const next=step(shot.x,shot.y,shot.d);shot.x=next.x;shot.y=next.y;
    if(!projectileHit(s,shot)){if(solidEvent(s,shot.x,shot.y))shot.remaining=0;else shot.remaining--;}
  }s.shots=s.shots.filter(q=>q.remaining>0);}
  function chase(ch,target){if(!ch.isMoving()){const d=ch.findDirectionTo(target.x,target.y);if(d)ch.moveStraight(d);}}
  function enemyHit(s,e,power=1.5){
    if(s.inv>0)return;
    const ch=$gamePlayer;
    if(!ch.isMoving()&&!ch.isJumping()&&!ch.isMoveRouteForcing()&&!ch.getInputDirection()){
      ch.turnTowardCharacter(e.event);
    }
    s.inv=cfg.inv;
    const a=hero(),baseDamage=Math.max(1,Math.round(e.b.atk*power-a.def*0.6));
    const dmg=core.cloak?.damage(a,e.c.id,baseDamage) ?? baseDamage;
    a.gainHp(-dmg);anim($gamePlayer,e.c.anim);addFx(s,'text',$gamePlayer,'-'+dmg,'#ff7373');targetPet(s,e);
    if(a.isDead()){
      if(cfg.over)SceneManager.goto(Scene_Gameover);
      else{s.shots=[];s.fx=[];s.petTarget=0;s.petReturn=false;releasePet();core.recover();s.inv=180;notice(s,'Luli retornou a um lugar seguro.');}
    }
  }
  function redPumpkin(s,e){
    const ev=e.event;
    const pose=name=>{
      const image='$AboboraVermelha'+name;
      if(ev.characterName()!==image)ev.setImage(image,0);
    };
    const aim=()=>{
      const dx=deltaX($gamePlayer,ev),dy=deltaY($gamePlayer,ev);
      return Math.abs(dx)>Math.abs(dy)?(dx>0?6:4):(dy>0?2:8);
    };
    let attack=e.redCharge;
    if(!attack){
      if(e.cd>0||dist(ev,$gamePlayer)>3||ev.isMoving())return false;
      attack=e.redCharge={phase:'warn',time:24,dir:aim(),pass:1,steps:0};
      ev.setDirection(attack.dir);pose('Alerta');
    }
    if(ev.isMoving())return true;
    if(attack.time>0){attack.time--;return true;}
    if(attack.phase==='warn'){
      ev.setDirection(attack.dir);
      attack.phase='dash';attack.steps=3;
    }
    if(attack.phase==='dash'){
      pose('Investida');
      const next=step(ev.x,ev.y,attack.dir);
      if(!wall(ev.x,ev.y,attack.dir)&&$gamePlayer.pos(next.x,next.y)){
        enemyHit(s,e);attack.steps=0;
        if($gamePlayer.isTransferring()||hero().isDead())return true;
      }else if(!wall(ev.x,ev.y,attack.dir)&&ev.canPass(ev.x,ev.y,attack.dir)){
        ev.moveStraight(attack.dir);attack.steps--;
      }else attack.steps=0;
      if(attack.steps>0)return true;
      if(attack.pass===1){
        attack.phase='pause';attack.time=18;
      }else{
        attack.phase='rest';attack.time=54;pose('Cansada');
      }
      return true;
    }
    if(attack.phase==='pause'){
      attack.pass=2;attack.phase='warn';attack.dir=aim();attack.time=24;
      ev.setDirection(attack.dir);pose('Alerta');return true;
    }
    delete e.redCharge;pose('');e.cd=e.c.cd;
    return true;
  }
  function thornBlocked(s,x,y){return !!enemyAt(s,x,y)||solidEvent(s,x,y);}
  function blackberry(s,e){
    const ev=e.event;
    let shot=e.thorn;
    if(!shot){
      const dx=deltaX($gamePlayer,ev),dy=deltaY($gamePlayer,ev);
      if(ev.isMoving()||ev.isMoveRouteForcing())return;
      if(e.cd>0)return;
      if((dx&&dy)||Math.abs(dx)+Math.abs(dy)>4){chase(ev,$gamePlayer);return;}
      const d=dx>0?6:dx<0?4:dy>0?2:8;
      let at=ev;
      for(let i=0;i<Math.abs(dx)+Math.abs(dy);i++){
        if(wall(at.x,at.y,d)){chase(ev,$gamePlayer);return;}
        at=step(at.x,at.y,d);
        if(thornBlocked(s,at.x,at.y)){chase(ev,$gamePlayer);return;}
      }
      ev.setDirection(d);
      e.thorn={x:ev.x,y:ev.y,d,warn:30,phase:0,left:4};
      return;
    }
    if(shot.warn>0){
      shot.x=ev.x;shot.y=ev.y;
      if(--shot.warn>0)return;
    }
    if(++shot.phase<6)return;
    shot.phase=0;
    const next=step(shot.x,shot.y,shot.d);
    if(!wall(shot.x,shot.y,shot.d)&&!thornBlocked(s,next.x,next.y)){
      shot.x=next.x;shot.y=next.y;
      if($gamePlayer.pos(next.x,next.y)){
        enemyHit(s,e);
      }else if(--shot.left>0)return;
    }
    delete e.thorn;
    e.cd=e.c.cd;
  }
  function drawThorn(s,b,shot){
    if(shot.warn>0){
      let at=shot;
      for(let i=0;i<4;i++){
        if(wall(at.x,at.y,shot.d))break;
        at=step(at.x,at.y,shot.d);
        if(thornBlocked(s,at.x,at.y))break;
        const p=screen(at.x,at.y);
        rect(b,p.x-17,p.y-9,34,18,'rgba(171,61,225,0.55)');
      }
      return;
    }
    const at=screen(shot.x,shot.y),next=step(shot.x,shot.y,shot.d);
    if(wall(shot.x,shot.y,shot.d)||thornBlocked(s,next.x,next.y))return;
    const dx=$gameMap.deltaX(next.x,shot.x),dy=$gameMap.deltaY(next.y,shot.y);
    const x=at.x+dx*shot.phase/6*$gameMap.tileWidth();
    const y=at.y+dy*shot.phase/6*$gameMap.tileHeight();
    const ctx=b.context;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
    ctx.fillStyle='#d994ff';ctx.strokeStyle='#571f70';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-8,-4);ctx.lineTo(-4,0);ctx.lineTo(-8,4);
    ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();b._baseTexture.update();
  }
  function updateEnemies(s){
    for(const e of live(s)){
      const ev=e.event, distance=dist(ev,$gamePlayer);if(e.cd>0)e.cd--;if(e.stun>0){e.stun--;continue;}
      if(core.bosses?.update(s,e,{
        dist,wall,step,
        solid:(x,y)=>$gameMap.eventsXyNt(x,y).some(other=>other!==ev&&other.isNormalPriority()&&!other._erased),
        chase:target=>chase(ev,target),
        hurt:power=>enemyHit(s,e,power),
        show:message=>notice(s,message)
      })){
        if(hero().isDead()||$gamePlayer.isTransferring())break;
        continue;
      }
      if(!e.returning&&!e.c.passive&&distance<=e.c.aggro&&dist($gamePlayer,e.home)<=e.c.leash)e.aggro=true;
      if(e.returning||(e.aggro&&(dist(ev,e.home)>=e.c.leash||dist($gamePlayer,e.home)>e.c.leash+e.c.range))||(!e.aggro&&dist(ev,e.home)>=e.c.leash)){
        if(!e.returning){e.returning=true;e.aggro=false;e.returnTicks=0;delete e.thorn;if(e.redCharge){delete e.redCharge;ev.setImage('$AboboraVermelha',0);}}
        if(dist(ev,e.home)===0){e.returning=false;e.b.recoverAll();e.cd=30;}
        else {if(!ev.isMoveRouteForcing())chase(ev,e.home);if(++e.returnTicks>240){if(!$gamePlayer.pos(e.home.x,e.home.y)&&!$gameMap.eventsXyNt(e.home.x,e.home.y).some(x=>x!==ev&&x.isNormalPriority()))ev.locate(e.home.x,e.home.y);e.returnTicks=0;}}
        continue;
      }
      if(!e.aggro)continue;
      if(/<ABS Blackberry>/i.test(ev.event().note)){
        blackberry(s,e);
        if($gamePlayer.isTransferring()||hero().isDead())break;
        continue;
      }
      if(/<ABS Red Pumpkin>/i.test(ev.event().note)&&redPumpkin(s,e)){
        if($gamePlayer.isTransferring()||hero().isDead())break;
        continue;
      }
      if(distance>e.c.range){if(!ev.isMoveRouteForcing()){ev.setMoveSpeed(Math.min(6,e.c.speed));chase(ev,$gamePlayer);}continue;}
      if(ev.isMoving())continue;
      // Adjacent melee cannot go through a wall. Longer range uses a straight clear line.
      const dx=deltaX($gamePlayer,ev),dy=deltaY($gamePlayer,ev);if(dx&&dy){if(!ev.isMoveRouteForcing())chase(ev,$gamePlayer);continue;}
      if(distance>0){const d=dx>0?6:dx<0?4:dy>0?2:8;let at={x:ev.x,y:ev.y},blocked=false;for(let n=0;n<distance;n++){if(wall(at.x,at.y,d)){blocked=true;break;}at=step(at.x,at.y,d);if(n<distance-1&&solidEvent(s,at.x,at.y)){blocked=true;break;}}if(blocked){if(!ev.isMoveRouteForcing())chase(ev,$gamePlayer);continue;}}
      if(e.cd>0||s.inv>0)continue;
      e.cd=e.c.cd;ev.turnTowardCharacter($gamePlayer);enemyHit(s,e);
      if(hero().isDead()||$gamePlayer.isTransferring())break;
    }
  }
  function petFollower(){if(!cfg.pet||!petEnabled())return null;return $gamePlayer.followers().visibleFollowers().find(f=>f.actor()&&f.actor().actorId()===cfg.pet)||null;}
  function releasePet(){if(rt&&rt.controlled){rt.controlled.setThrough(rt.petThrough);rt.controlled=null;}}
  function updatePet(s){
    if(s.petCd>0)s.petCd--;
    const f=petFollower();if(!f||$gamePlayer.followers().areGathering()){releasePet();s.petTarget=0;s.petReturn=false;return;}
    const a=f.actor();if(!a.isAlive()){releasePet();s.petTarget=0;s.petReturn=false;return;}
    let e=s.enemies.get(s.petTarget);
    if(!e||e.dead||e.returning||e.event._erased||dist(e.event,$gamePlayer)>cfg.tr||dist(f,$gamePlayer)>cfg.tr+2){if(s.petTarget)s.petReturn=true;s.petTarget=0;e=null;}
    if(!e&&!s.petReturn){releasePet();return;}
    if(s.controlled!==f){releasePet();s.controlled=f;s.petThrough=f.isThrough();}
    const target=e?e.event:$gamePlayer;
    if(!e&&dist(f,target)<=1){s.petReturn=false;s.petStuck=0;releasePet();return;}
    if(e&&dist(f,target)<=1){
      if(!f.isMoving()&&s.petCd<=0){const dx=deltaX(target,f),dy=deltaY(target,f),d=dx>0?6:dx<0?4:dy>0?2:8;if(dist(f,target)===0||!wall(f.x,f.y,d)){f.turnTowardCharacter(target);s.petCd=cfg.tc;damage(s,e,a,$dataSkills[cfg.petSkill]||null,true);}}
    }else if(!f.isMoving()){
      // Followers are normally through; require actual map passability while fighting.
      f.setThrough(false);chase(f,target);f.setThrough(s.petThrough);
    }
    const pos=f.x+','+f.y;if(pos===s.petLast&&!f.isMoving()&&(!e||dist(f,target)>1))s.petStuck++;else s.petStuck=0;s.petLast=pos;
    if(s.petStuck>120){s.petTarget=0;s.petReturn=false;s.petStuck=0;releasePet();f.locate($gamePlayer.x,$gamePlayer.y);}
  }
  const follow=Game_Follower.prototype.chaseCharacter;
  Game_Follower.prototype.chaseCharacter=function(ch){if(rt&&rt.running&&rt.controlled===this&&(rt.petTarget||rt.petReturn)&&isReady()&&!$gamePlayer.followers().areGathering())return;follow.call(this,ch);};
  const autonomous=Game_Event.prototype.updateSelfMovement;
  Game_Event.prototype.updateSelfMovement=function(){const e=rt&&rt.enemies.get(this.eventId());if(rt&&rt.running&&isReady()&&e&&e.event===this&&(e.aggro||e.returning||e.stun>0)&&!e.dead)return;autonomous.call(this);};
  function update(s){core.spawn.update();scan(s);const a=hero();if(!a)return;learn(a);for(const k of slots)if(s.cd[k]>0)s.cd[k]--;if(s.inv>0)s.inv--;if(s.noticeT>0)s.noticeT--;
    const action=core.ui?.takeAttack?.()||(TouchInput.isTriggered()?touchSlot():null);
    if(action){
      $gameTemp.clearDestination();
      if(action.k==='hp'||action.k==='mp')core.ui.usePotion(action.k,a);
      else if(action.k!=='basic'||!core.ui?.touchPad?.()||!core.ui.interact())cast(s,action.k,true);
    }
    for(const k of slots)if(Input.isTriggered(keys[k].sym))cast(s,k);
    updateShots(s);if(s.id===33)core.patrolTeam?.assist(s,live(s),(ch,t,color)=>addFx(s,"text",ch,t,color));updateEnemies(s);if(a.isAlive()&&!$gamePlayer.isTransferring())updatePet(s);s.fx=s.fx.filter(f=>--f.t>0);
  }
  function screen(x,y){return {x:($gameMap.adjustX(x)+0.5)*$gameMap.tileWidth(),y:($gameMap.adjustY(y)+0.5)*$gameMap.tileHeight()};}
  function rect(b,x,y,w,h,c){b.fillRect(Math.round(x),Math.round(y),Math.max(0,Math.round(w)),Math.max(0,Math.round(h)),c);}
  function text(b,t,x,y,w,h,size=16,color='#ffffff',align='left'){b.fontSize=size;b.textColor=color;b.outlineColor='rgba(0,0,0,0.85)';b.outlineWidth=3;b.drawText(String(t),x,y,w,h,align);}
  function buttons(){const w=Math.min(116,Math.floor((Graphics.width-24)/3));return slots.map((k,i)=>({k,x:Graphics.width-12-(3-i)*w,y:Graphics.height-62,w:w-5,h:50}));}
  function touchSlot(){if(!cfg.hud||!isReady())return null;if(core.ui&&core.ui.enabled)return core.ui.slot();return buttons().find(b=>TouchInput.x>=b.x&&TouchInput.x<=b.x+b.w&&TouchInput.y>=b.y&&TouchInput.y<=b.y+b.h);}
  function draw(scene,s){const b=scene._luliAbsLayer.bitmap;b.clear();const a=hero();if(!a)return;
    core.bosses?.draw(s,b,screen);
    for(const e of live(s)){const x=e.event.screenX()-19,y=e.event.screenY()-$gameMap.tileHeight()-12;rect(b,x-1,y-1,40,7,'#18131b');rect(b,x,y,38,5,'#66353c');rect(b,x,y,38*e.b.hpRate(),5,'#ed6c73');}
    for(const e of live(s)){
      if(e.thorn&&!(e.stun>0))drawThorn(s,b,e.thorn);
      const charge=e.redCharge;
      if(charge?.phase!=='warn')continue;
      let at=e.event;
      for(let i=0;i<3;i++){
        if(wall(at.x,at.y,charge.dir))break;
        at=step(at.x,at.y,charge.dir);
        if(solidEvent(s,at.x,at.y)||enemyAt(s,at.x,at.y))break;
        const pt=screen(at.x,at.y);
        rect(b,pt.x-15,pt.y-15,30,30,'rgba(255,62,73,0.30)');
      }
    }
    for(const shot of s.shots){
      const at=screen(shot.x,shot.y),ray=shot.ray;
      let dx,dy;
      if(ray){
        dx=ray.vx*ray.frames/6-ray.offsetX;
        dy=ray.vy*ray.frames/6-ray.offsetY;
      }else{
        const n=step(shot.x,shot.y,shot.d);
        dx=$gameMap.deltaX(n.x,shot.x)*shot.phase/6;
        dy=$gameMap.deltaY(n.y,shot.y)*shot.phase/6;
      }
      const x=at.x+dx*$gameMap.tileWidth(),y=at.y+dy*$gameMap.tileHeight();
      const vx=ray?ray.vx:(shot.d===6?1:shot.d===4?-1:0);
      const vy=ray?ray.vy:(shot.d===2?1:shot.d===8?-1:0);
      for(let i=5;i>=1;i--){
        b.drawCircle(x-vx*i*5,y-vy*i*5,10-i,'rgba(245,79,195,'+(0.55-i*0.08)+')');
      }
      b.drawCircle(x,y,12,'rgba(255,99,212,0.35)');
      b.drawCircle(x,y,8,'#ff91dc');
      b.drawCircle(x,y,5,'#fff0ff');
    }
    for(const e of live(s))if(e.stun>0){
      const x=e.event.screenX(),y=e.event.screenY()-$gameMap.tileHeight()-22;
      for(let i=0;i<3;i++){
        const angle=(e.stun/8)+i*Math.PI*2/3;
        b.drawCircle(x+Math.cos(angle)*12,y+Math.sin(angle)*4,2.5,'#ffe8a0');
      }
    }
    for(const f of s.fx){const pt=screen(f.x,f.y);if(f.type==='text')text(b,f.text,pt.x-65,pt.y-38-(f.max-f.t)*0.5,130,24,18,f.color,'center');else if(f.type==='reward'){
      const w=Math.min(f.questDrops.length?330:200,Graphics.width);
      const x=Math.max(0,Math.min(Graphics.width-w,pt.x-w/2));
      const y=Math.max(2,pt.y-66-f.questDrops.length*20-(f.max-f.t)*0.18);
      if(f.text)text(b,f.text,x,y,w,24,18,f.color,'center');
      for(const [i,name] of f.questDrops.entries())text(b,'Item de missão: '+name,x,y+(f.text?24:0)+i*20,w,20,16,'#baffdf','center');
    }else if(f.type==='slash')b.drawCircle(pt.x,pt.y,Math.max(2,f.t/3),f.color);else{
      const progress=1-f.t/f.max;
      const impact=f.type==='prismImpact';
      if(impact&&progress>0.45)continue;
      const radius=impact?7+progress*43:Math.max(1,cfg.ar*$gameMap.tileWidth()*progress);
      const ctx=b.context;
      ctx.save();
      ctx.globalAlpha=impact?Math.max(0,1-progress*2):f.t/f.max;
      for(let ring=0;ring<(impact?1:2);ring++){
        ctx.strokeStyle=ring?'#ffe6ff':'#ea64c9';
        ctx.lineWidth=ring?2:5;
        ctx.beginPath();
        ctx.arc(pt.x,pt.y,radius*(ring?0.78:1),0,Math.PI*2);
        ctx.stroke();
      }
      for(let i=0;i<(impact?6:12);i++){
        const angle=i*Math.PI/6*(impact?2:1)+progress;
        const x=pt.x+Math.cos(angle)*radius,y=pt.y+Math.sin(angle)*radius;
        ctx.fillStyle=i%2?'#fff0ff':'#ffc974';
        ctx.beginPath();
        ctx.moveTo(x,y-8);ctx.lineTo(x+4,y);ctx.lineTo(x,y+8);ctx.lineTo(x-4,y);
        ctx.fill();
      }
      ctx.restore();
      b._baseTexture.update();
    }}

    if(!cfg.hud)return;
    if(core.ui&&core.ui.enabled){core.ui.draw(b,a,s,slotInfo,keys,!!(cfg.pet&&petFollower()));return;}
    const panelW=Math.min(252,Graphics.width-24);rect(b,12,12,panelW,78,'rgba(20,17,29,0.86)');text(b,a.name()+'  Nv. '+a.level,22,15,panelW-20,22,17);
    for(const [i,label,v,max,col] of [[0,'HP',a.hp,a.mhp,'#ed6574'],[1,'MP',a.mp,a.mmp,'#729eff']]){const y=40+i*22;rect(b,55,y,panelW-55,17,'#363344');rect(b,55,y,(panelW-55)*(max?v/max:0),17,col);text(b,label,22,y-2,31,20,13);text(b,v+'/'+max,55,y-2,panelW-55,20,13,'#ffffff','center');}
    if(cfg.pet&&petFollower())text(b,s.petTarget?'Tóto: protegendo':'Tóto: acompanhando',15,92,240,23,15,'#f9dfae');
    for(const q of buttons()){const i=slotInfo(q.k,a);const locked=!i.skill||a.level<i.level;rect(b,q.x,q.y,q.w,q.h,locked?'rgba(35,35,44,0.85)':'rgba(45,29,55,0.92)');rect(b,q.x,q.y,q.w,2,locked?'#666672':'#e6b0e8');const name={basic:'Ataque',projectile:'Projétil',area:'Área'}[q.k];text(b,keys[q.k].label+' · '+name,q.x,q.y+3,q.w,22,14,locked?'#b6b6c4':'#ffffff','center');const cd=s.cd[q.k];text(b,locked?(!i.skill?'Configurar':'Nv. '+i.level):cd>0?(cd/60).toFixed(1)+'s':'Pronto',q.x,q.y+25,q.w,20,13,locked?'#b6b6c4':'#f3d2ff','center');}
    const tracked=core.quests&&core.quests.tracked();
    if(tracked&&Graphics.width>=560){const qw=Math.min(260,Graphics.width-panelW-45),qx=Graphics.width-qw-12;rect(b,qx,12,qw,52,'rgba(20,17,29,0.86)');text(b,tracked.title,qx+8,15,qw-16,22,15,'#ffe3ab');text(b,tracked.ready?'Volte ao NPC para resgatar':tracked.count+'/'+tracked.total,qx+8,36,qw-16,22,14);}
    if(s.noticeT>0)text(b,s.notice,0,Graphics.height-99,Graphics.width,28,17,'#ffe3ab','center');
  }
  const create=Scene_Map.prototype.createDisplayObjects;
  Scene_Map.prototype.createDisplayObjects=function(){create.call(this);this._luliAbsLayer=new Sprite(new Bitmap(Graphics.width,Graphics.height));this._luliAbsLayer.visible=false;this.addChild(this._luliAbsLayer);};
  const updateScene=Scene_Map.prototype.update;
  Scene_Map.prototype.update=function(){updateScene.call(this);if(!this._luliAbsLayer)return;const s=state();const ready=this.isActive()&&isReady()&&!SceneManager.isSceneChanging();s.running=!!ready;this._luliAbsLayer.visible=!!ready;
    if(!ready){releasePet();return;}
    if(this._luliAbsLayer.bitmap.width!==Graphics.width||this._luliAbsLayer.bitmap.height!==Graphics.height){this._luliAbsLayer.bitmap.destroy();this._luliAbsLayer.bitmap=new Bitmap(Graphics.width,Graphics.height);}
    update(s);if(hero()&&hero().isAlive())draw(this,s);
  };
  const terminate=Scene_Map.prototype.terminate;
  Scene_Map.prototype.terminate=function(){releasePet();if(rt)rt.running=false;terminate.call(this);if(this._luliAbsLayer){this._luliAbsLayer.bitmap.destroy();this._luliAbsLayer.destroy();this._luliAbsLayer=null;}};
  function hitSprite(sprite,x,y){
    return sprite&&sprite.visible&&sprite.getBounds().contains(x,y);
  }
  function clickedEnemy(scene,s,x,y){
    const tile=enemyAt(s,$gameMap.canvasToMapX(x),$gameMap.canvasToMapY(y));
    if(tile)return tile;
    // Tall enemies can be tapped above the tile occupied by their feet.
    const sprites=scene._spriteset?._characterSprites||[];
    for(const e of live(s)){
      if(hitSprite(sprites.find(sprite=>sprite.checkCharacter(e.event)),x,y))return e;
    }
    return null;
  }
  Scene_Map.prototype.processMapTouch=function(){
    this._touchCount=0;
    if(!TouchInput.isTriggered()||!isReady()||!$gamePlayer.canMove()||
        this.isAnyButtonPressed()||touchSlot()||hitSprite(this._menuButton,TouchInput.x,TouchInput.y))return;
    $gameTemp.clearDestination();
    const s=state(),e=clickedEnemy(this,s,TouchInput.x,TouchInput.y);
    if(!e)return;
    const ch=$gamePlayer;
    ch.turnTowardCharacter(e.event);
    const distance=dist(ch,e.event);
    if(distance>1){notice(s,'Chegue mais perto para atacar.');return;}
    if(distance===1&&wall(ch.x,ch.y,ch.direction()))return;
    cast(s,'basic',true,e);
  };
  function hasBasicTarget(){
    const ch=$gamePlayer,d=ch.direction(),p=step(ch.x,ch.y,d),s=state();
    return !!(enemyAt(s,ch.x,ch.y)||(!wall(ch.x,ch.y,d)&&enemyAt(s,p.x,p.y)));
  }
  core.abs={state:()=>state(),hasBasicTarget,hudVisible:()=>cfg.hud&&isReady(),resetEnemy(id){PluginManager.callCommand({eventId:()=>id},NAME,'resetEnemy',{eventId:String(id)});}};
  // Combat commands do not touch the native event system.
  PluginManager.registerCommand(NAME,'enable',()=>{$gameSystem._luliAbsEnabled=true;});
  PluginManager.registerCommand(NAME,'disable',()=>{$gameSystem._luliAbsEnabled=false;releasePet();if(rt){rt.running=false;rt.shots=[];rt.fx=[];rt.petTarget=0;rt.petReturn=false;}});
  PluginManager.registerCommand(NAME,'petEnabled',args=>{$gameSystem._luliAbsPetEnabled=args.value==='true';if(!petEnabled()){releasePet();if(rt){rt.petTarget=0;rt.petReturn=false;}}});
  PluginManager.registerCommand(NAME,'resetEnemy',function(args){const id=Number(args.eventId)||this.eventId();const ev=$gameMap.event(id);if(!ev||!enemyDefinition(ev))return;const s=state(),old=s.enemies.get(id);core.spawn.clear(s.id,id);const first=ev.event().pages[0];const txt=((first && first.list)||[]).filter(c=>c.code===108||c.code===408).map(c=>c.parameters[0]).join('\n')+'\n'+(ev.event().note||'');const sw=old && old.c.sw != null ? old.c.sw : String(tag(txt,'Switch')||'A').toUpperCase();if(/^[ABCD]$/.test(sw))$gameSelfSwitches.setValue([$gameMap.mapId(),id,sw],false);ev._erased=false;ev.refresh();const home=ev.event();ev.locate(home.x,home.y);s.enemies.delete(id);});
})();
