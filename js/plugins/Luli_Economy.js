/*:
 * @target MZ
 * @plugindesc v0.9.1 - Economia, registro de comércio e metas de poupança.
 * @author Luli Engine
 * @base Luli_Core
 * @orderAfter Luli_Core
 * @param startingGold
 * @text Ouro inicial (somente jogo novo)
 * @type number
 * @min 0
 * @default 100
 * @param goalName
 * @text Nome da meta inicial
 * @type string
 * @default Primeira casa
 * @param goalAmount
 * @text Valor da meta inicial
 * @type number
 * @min 1
 * @default 3000
 * @command setGoal
 * @text Definir meta de economia
 * @arg name
 * @text Nome
 * @type string
 * @default Primeira casa
 * @arg amount
 * @text Valor em ouro
 * @type number
 * @min 1
 * @default 3000
 * @command summary
 * @text Mostrar saldo, meta e comércio
 * @help Lojas usam o comando nativo Processar loja. Os preços de venda
 * são metade do preço de banco de dados (arredondado para baixo).
 * Não use preço de compra menor que o de revenda.
 * Metas são informativas: não reservam ouro nem concedem recompensas.
 * Estatísticas contam compras/vendas em lojas nativas após instalar o plugin.
 * Ouro inicial é concedido apenas ao configurar o grupo de um novo jogo.
 */
(function(){
 'use strict';
 var core=window.LuliEngine,NAME='Luli_Economy',p=PluginManager.parameters(NAME);
 if(!core)throw new Error(NAME+' requer Luli_Core.');
 function integer(v,fallback,min,max){var n=Number(v);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.floor(n))):fallback;}
 function data(){var d=core.data();if(!d.economy)d.economy={};var e=d.economy;
  if(!e.goal)e.goal={name:String(p.goalName||'Primeira casa'),amount:integer(p.goalAmount,3000,1,99999999)};
  ['spent','earned','bought','sold'].forEach(function(k){if(!Number.isFinite(e[k])||e[k]<0)e[k]=0;});return e;
 }
 function setGoal(name,amount){var e=data();e.goal={name:String(name||'Meta').trim().slice(0,80)||'Meta',amount:integer(amount,3000,1,$gameParty.maxGold())};return status();}
 function status(){var e=data(),balance=$gameParty.gold(),goal=e.goal;return {name:goal.name,amount:goal.amount,balance:balance,remaining:Math.max(0,goal.amount-balance),percent:Math.min(100,Math.floor(balance*100/goal.amount)),spent:e.spent,earned:e.earned,bought:e.bought,sold:e.sold};}
 function say(interpreter,lines){lines.forEach(function(l){$gameMessage.add(l);});if(interpreter&&interpreter.setWaitMode)interpreter.setWaitMode('message');}
 var setup=Game_Party.prototype.setupStartingMembers;
 Game_Party.prototype.setupStartingMembers=function(){setup.call(this);var e=data();if(!e.initialized){this.gainGold(integer(p.startingGold,100,0,this.maxGold()));e.initialized=true;}};
 var buy=Scene_Shop.prototype.doBuy,sell=Scene_Shop.prototype.doSell,maxSell=Scene_Shop.prototype.maxSell;
 // Disable the invalid offer visibly in the native buy window as well.
 function validOffer(item,price){return !!item&&Number.isFinite(price)&&price>=Math.floor(Math.max(0,Number(item.price)||0)/2);}
 if(typeof Window_ShopBuy!=='undefined'){var offerEnabled=Window_ShopBuy.prototype.isEnabled;Window_ShopBuy.prototype.isEnabled=function(item){return validOffer(item,this.price(item))&&offerEnabled.call(this,item);};}
 Scene_Shop.prototype.maxSell=function(){var n=maxSell.call(this),price=this.sellingPrice();return price>0?Math.min(n,Math.floor(($gameParty.maxGold()-$gameParty.gold())/price)):n;};
 Scene_Shop.prototype.doBuy=function(number){var item=this._item;if(!item)return;var price=this.buyingPrice();if(!Number.isFinite(price)||price<0)return;
  // A custom purchase price below resale is not a valid economy transaction.
  if(!validOffer(item,price))return;
  var count=$gameParty.numItems(item),gold=$gameParty.gold(),room=$gameParty.maxItems(item)-count;
  var n=integer(number,0,0,Math.max(0,Math.min(room,price>0?Math.floor(gold/price):room)));if(!n)return;
  buy.call(this,n);var e=data(),paid=gold-$gameParty.gold(),qty=$gameParty.numItems(item)-count;e.spent+=paid;e.bought+=qty;
  core.emit('shopBought',{itemId:item.id,quantity:qty,gold:paid});
 };
 Scene_Shop.prototype.doSell=function(number){var item=this._item;if(!item||this._purchaseOnly)return;var price=this.sellingPrice();if(!Number.isFinite(price)||price<=0)return;
  var count=$gameParty.numItems(item),gold=$gameParty.gold(),n=integer(number,0,0,Math.max(0,this.maxSell()));if(!n)return;
  sell.call(this,n);var e=data(),paid=$gameParty.gold()-gold,qty=count-$gameParty.numItems(item);e.earned+=paid;e.sold+=qty;
  core.emit('shopSold',{itemId:item.id,quantity:qty,gold:paid});
 };
 PluginManager.registerCommand(NAME,'setGoal',function(args){var s=setGoal(args.name,args.amount);say(this,['Nova meta: '+s.name+' ('+s.amount+' G).','Saldo: '+s.balance+' G. Faltam '+s.remaining+' G.']);});
 PluginManager.registerCommand(NAME,'summary',function(){var s=status();say(this,['Meta: '+s.name+' — '+s.amount+' G','Saldo: '+s.balance+' G ('+s.percent+'%).',s.remaining?'Faltam '+s.remaining+' G.':'Meta atingida!','Vendas: '+s.earned+' G | Compras: '+s.spent+' G']);});
 core.economy={data:data,status:status,setGoal:setGoal};
})();
