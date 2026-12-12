/*:
 * @target MZ
 * @plugindesc Melhorias pagas da Varinha Prismática.
 *
 * @command open
 * @text Abrir melhorias de varinha
 */
(() => {
    "use strict";
    if (typeof Scene_MenuBase === "undefined" || typeof Window_Command === "undefined") return;

    const prices = [25, 75, 150, 250, 400, 550, 700, 900, 1200, 1600, 2200, 3000];
    const gates = [null, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3];
    const bonuses = ["normal", "defesa", "agilidade", "sorte"];
    const actorId = 1;
    const branch = () => $dataItems.find(item => item?.meta?.LuliWandBranch);
    const wand = (level, bonus) => $dataWeapons.find(item => item?.meta?.LuliWand === level + "," + bonus);
    const displayBonus = { normal: "Sem adicional", defesa: "DEF +1", agilidade: "AGI +1", sorte: "SOR +1" };
    const currency = () => TextManager.currencyUnit;

    function equippedSlot(item) {
        if (!item) return -1;
        return $gameActors.actor(actorId).equips().indexOf(item);
    }

    function requirement(level) {
        const bossIndex = gates[level];
        const bosses = LuliEngine.bosses;
        const simulated = $gameMap.mapId() === 18 && bossIndex < ($gameTemp._luliArenaWandVictories || 0);
        return bossIndex == null || simulated || bosses.progress()[bosses.maps[bossIndex]]
            ? "" : "Derrote " + bosses.names[bossIndex] + ".";
    }

    function upgrade(level, bonus = "normal", equipped = false, choice = "") {
        const source = level ? wand(level, bonus) : branch();
        const cost = prices[level];
        const actor = $gameActors.actor(actorId);
        const slot = equipped ? equippedSlot(source) : -1;
        if (!source || !cost || (equipped ? slot < 0 : !$gameParty.hasItem(source))) {
            return { ok: false, text: "Escolha uma varinha ou um galho disponível." };
        }
        const locked = requirement(level);
        if (locked) return {ok: false, text: locked};
        if ($gameParty.gold() < cost) return { ok: false, text: "Ouro insuficiente." };
        if (level === 11 && bonus === "normal" && !bonuses.slice(1).includes(choice)) {
            return {ok: false, text: "Escolha o adicional final."};
        }
        const resultBonus = level === 11 && bonus === "normal" ? "final_" + choice :
            level ? bonus : bonuses[Math.floor(Math.random() * bonuses.length)];
        const target = wand(level + 1, resultBonus);
        if (!target || $gameParty.numItems(target) >= $gameParty.maxItems(target) ||
            (equipped && (!actor.canEquip(target) || !actor.isEquipChangeOk(slot)))) {
            return { ok: false, text: "Não foi possível receber a melhoria." };
        }
        $gameParty.loseGold(cost);
        if (equipped) {
            actor.forceChangeEquip(slot, target);
        } else {
            $gameParty.gainItem(target, 1);
            $gameParty.loseItem(source, 1);
        }
        return { ok: true, text: target.name + " · ATQ +" + target.params[2] +
            " · " + bonusText(resultBonus, level + 1) };
    }

    function bonusText(bonus, level) {
        if (bonus.startsWith("final_")) return displayBonus[bonus.slice(6)];
        const label = displayBonus[bonus];
        return level === 12 && bonus !== "normal" ? label.replace("+1", "+2") : label;
    }

    class WandList extends Window_Command {
        makeCommandList() {
            const material = branch();
            if (material && $gameParty.hasItem(material)) {
                this.addCommand("Galho · " + prices[0] + " " + currency(), "upgrade", true, {level: 0});
            }
            for (let level = 1; level < prices.length; level++) {
                for (const bonus of bonuses) {
                    const item = wand(level, bonus);
                    if (!item) continue;
                    const label = "+" + level + " → +" + (level + 1) + " · " + bonusText(bonus, level) +
                        " · " + prices[level] + " " + currency();
                    const choices = level === 11 && bonus === "normal" ? bonuses.slice(1) : [""];
                    for (const choice of choices) {
                        const title = choice ? label + " → " + displayBonus[choice] : label;
                        if ($gameParty.hasItem(item)) this.addCommand(title, "upgrade", true, {level, bonus, choice});
                        if (equippedSlot(item) >= 0) this.addCommand("Equipada: " + title, "upgrade", true, {level, bonus, choice, equipped: true});
                    }
                }
            }
            this.addCommand("Voltar", "cancel");
        }

        updateHelp() {
            const option = this.currentExt();
            const text = option ? requirement(option.level) : "";
            const bonus = option?.choice ? displayBonus[option.choice] : option?.bonus ? bonusText(option.bonus, option.level + 1) : "";
            const details = option ? option.level === 0
                ? "Ataque +2 · Chance de Defesa, Agilidade ou Sorte +1."
                : "Etapa " + (option.level + 1) + " · Ataque +" + (option.level + 2) + " · " + bonus : "";
            this._helpWindow?.setText((text || "Saldo: " + $gameParty.gold() + " " + currency()) + "\n" + details);
        }
    }

    class WandService extends Scene_MenuBase {
        create() {
            super.create();
            this.createHelpWindow();
            this._helpWindow.setText("Melhorias da varinha · Saldo: " + $gameParty.gold() + " " + currency() +
                "\nCada melhoria aumenta o ataque. O primeiro trabalho pode dar um adicional.");
            this._list = new WandList(new Rectangle(0, this.mainAreaTop(), Graphics.boxWidth, this.mainAreaHeight()));
            this._list.setHelpWindow(this._helpWindow);
            this._list.setHandler("upgrade", this.improve.bind(this));
            this._list.setHandler("cancel", this.popScene.bind(this));
            this.addWindow(this._list);
        }

        improve() {
            const option = this._list.currentExt();
            const result = upgrade(option.level, option.bonus, option.equipped, option.choice);
            if (result.ok) SoundManager.playShop();
            else SoundManager.playBuzzer();
            const previous = this._list.index();
            this._list.refresh();
            this._list.select(Math.min(previous, this._list.maxItems() - 1));
            this._list.activate();
            this._helpWindow.setText(result.text + "\nSaldo: " + $gameParty.gold() + " " + currency());
        }
    }

    LuliEngine.wands = { first: () => upgrade(0) };
    PluginManager.registerCommand("Luli_Wands", "open", () => SceneManager.push(WandService));
})();
