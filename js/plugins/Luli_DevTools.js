/*:
 * @target MZ
 * @plugindesc v0.2.0 - Painel de homologação (somente playtest do editor).
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_ABS
 * @help F6 abre o painel quando executado pelo teste de jogo do RPG Maker.
 * Não funciona no jogo publicado. Feche diálogos antes de abrir.
 */
(() => {
  'use strict';
  const core=window.LuliEngine;if(!core)throw new Error('Luli_DevTools requer Luli_Core.');
  if(!Utils.isOptionValid('test'))return;
  const sym='luliDev';if(!Input.keyMapper[117])Input.keyMapper[117]=sym;
  class Window_LuliDev extends Window_Command {
    makeCommandList(){
      this.addCommand('+ 500 G','gold');this.addCommand('+ 1 nível (grupo)','level');this.addCommand('Restaurar HP / MP','heal');this.addCommand('Liberar respawns deste mapa','spawn');this.addCommand('Liberar coletas deste mapa','resources');this.addCommand('Simular derrota / retorno seguro','defeat');this.addCommand('Ver diagnóstico no console (F8)','diagnostics');this.addCommand('+ 20 vínculo de Tóto','bond',!!core.companion);this.addCommand('Voltar ao jogo','cancel');
    }
  }
  class Scene_LuliDev extends Scene_MenuBase {
    create(){super.create();const w=Math.min(540,Graphics.boxWidth-32),h=this.calcWindowHeight(9,true);const win=new Window_LuliDev(new Rectangle(Math.floor((Graphics.boxWidth-w)/2),this.mainAreaTop(),w,Math.min(h,this.mainAreaHeight())));this._dev=win;this.addWindow(win);
      const run=(fn)=>()=>{fn();SoundManager.playOk();win.activate();};
      win.setHandler('gold',run(()=>$gameParty.gainGold(500)));
      win.setHandler('level',run(()=>{for(const a of $gameParty.allMembers())a.changeLevel(Math.min(a.maxLevel(),a.level+1),false);}));
      win.setHandler('heal',run(()=>{for(const a of $gameParty.allMembers())a.recoverAll();}));
      win.setHandler('spawn',run(()=>core.spawn.clearMap()));
      win.setHandler('resources',run(()=>{if(core.world)core.world.resetMap();}));
      win.setHandler('defeat',()=>{core.recover();this.popScene();});
      win.setHandler('diagnostics',run(()=>console.log('Luli Engine',JSON.parse(JSON.stringify(core.data())),{map:$gameMap.mapId(),party:$gameParty.allMembers().map(a=>({id:a.actorId(),level:a.level,hp:a.hp}))})));
      win.setHandler('bond',run(()=>{if(core.companion)core.companion.award(20,'dev');}));
      win.setHandler('cancel',this.popScene.bind(this));
    }
  }
  const update=Scene_Map.prototype.update;Scene_Map.prototype.update=function(){update.call(this);if(this.isActive()&&!SceneManager.isSceneChanging()&&!$gameMap.isEventRunning()&&!$gameMessage.isBusy()&&!$gamePlayer.isTransferring()&&Input.isTriggered(sym))SceneManager.push(Scene_LuliDev);};
})();
