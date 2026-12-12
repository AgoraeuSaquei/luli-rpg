/*:
 * @target MZ
 * @plugindesc Mochila e venda em grade, com retrato da Luli.
 */
(() => {
    "use strict";
    if (typeof Scene_Item === "undefined" || typeof Window_ShopSell === "undefined") return;

    const gold = "#f8dfa4";
    const categories = { item: "Itens", weapon: "Armas", armor: "Defesa", keyItem: "Missão" };

    const tabIcons = { item: 320, weapon: 321, armor: 322, keyItem: 323 };

    class ItemTabs extends Window_ItemCategory {
        drawItem(index) {
            const rect = this.itemLineRect(index);
            const label = this.commandName(index);
            const icon = tabIcons[this.commandSymbol(index)];
            if (icon === undefined) return super.drawItem(index);
            const size = Math.min(25, rect.height);
            const width = Math.min(rect.width, size + 6 + this.textWidth(label));
            const x = rect.x + Math.floor((rect.width - width) / 2);
            const y = rect.y + Math.floor((rect.height - size) / 2);
            this.resetTextColor();
            this.changePaintOpacity(this.isCommandEnabled(index));
            this.contents.blt(ImageManager.loadSystem("IconSet"), icon % 16 * 32, Math.floor(icon / 16) * 32, 32, 32, x, y, size, size);
            this.drawText(label, x + size + 6, rect.y, Math.max(0, width - size - 6));
            this.changePaintOpacity(true);
        }
        makeCommandList() {
            super.makeCommandList();
            for (const entry of this._list) entry.name = categories[entry.symbol] || entry.name;
        }
    }

    class SellTabs extends ItemTabs {
        needsCommand(name) {
            return name !== "keyItem" && super.needsCommand(name);
        }
    }

    class Portrait extends Window_Base {
        constructor(rect, title) {
            super(rect);
            const face = ImageManager.loadFace("Luli_Faceset_576x288");
            face.addLoadListener(() => {
                if (!this.contents) return;
                const size = Math.min(144, this.innerWidth, this.innerHeight - this.lineHeight() * 2);
                const x = Math.floor((this.innerWidth - size) / 2);
                const y = this.lineHeight();
                this.drawText(title, 0, 0, this.innerWidth, "center");
                if (size > 0) this.contents.blt(face, 0, 0, 144, 144, x, y, size, size);
                this.changeTextColor(gold);
                this.drawText("Luli", 0, y + Math.max(size, 0), this.innerWidth, "center");
            });
        }
    }

    function grid(Base) {
        return class extends Base {
            maxCols() { return Math.max(2, Math.min(4, Math.floor(this.innerWidth / 68))); }
            itemHeight() { return 68; }
            colSpacing() { return 8; }
            rowSpacing() { return 8; }

            drawAllItems() {
                const first = this.topIndex();
                for (let i = 0; i < this.maxVisibleItems(); i++) {
                    const index = first + i;
                    this.drawItemBackground(index);
                    if (index < this.maxItems()) this.drawItem(index);
                }
            }

            drawItemBackground(index) {
                const {x, y, width, height} = this.itemRect(index);
                this.contentsBack.fillRect(x, y, width, height, "#201728");
                this.contentsBack.strokeRect(x, y, width, height, "#79576e");
            }

            drawItem(index) {
                const item = this.itemAt(index);
                if (!item) return;
                const {x, y, width, height} = this.itemRect(index);
                const size = Math.max(1, Math.min(40, width - 10));
                const iw = ImageManager.iconWidth;
                const ih = ImageManager.iconHeight;
                this.changePaintOpacity(this.isEnabled(item));
                this.contents.blt(ImageManager.loadSystem("IconSet"), item.iconIndex % 16 * iw,
                    Math.floor(item.iconIndex / 16) * ih, iw, ih, x + (width - size) / 2, y + 3, size, size);
                this.changePaintOpacity(true);
                this.contents.fontSize = 16;
                this.changeTextColor(gold);
                this.contents.drawText($gameParty.numItems(item), x + 4, y + height - 21, width - 10, 20, "right");
                this.resetFontSettings();
            }
        };
    }

    class BackpackGrid extends grid(Window_ItemList) {
        updateHelp() {
            const item = this.item();
            this._helpWindow?.setText(item ? item.name + "\n" + item.description : "");
        }
    }

    class SellGrid extends grid(Window_ShopSell) {
        includes(item) {
            return super.includes(item) && item.price > 0;
        }

        isEnabled(item) {
            if (!super.isEnabled(item)) return false;
            const price = Math.floor(item.price / 2);
            return price > 0 && $gameParty.maxGold() - $gameParty.gold() >= price;
        }

        updateHelp() {
            const item = this.item();
            const price = item ? Math.floor(item.price / 2) : 0;
            this._helpWindow?.setText(item ? item.name + "  ·  " + $gameParty.numItems(item) +
                " no inventário\nPor unidade: " + price + " " + TextManager.currencyUnit : "");
        }
    }

    function addTabs(scene, Tabs, cancel) {
        const tabs = new Tabs(scene.categoryWindowRect());
        scene._categoryWindow = tabs;
        tabs.setHelpWindow(scene._helpWindow);
        tabs.setHandler("ok", scene.onCategoryOk.bind(scene));
        tabs.setHandler("cancel", cancel.bind(scene));
        scene.addWindow(tabs);
        return tabs;
    }

    function addGrid(scene, Grid, rect, title, ok, cancel) {
        const tabs = scene._categoryWindow;
        if (!tabs.needsSelection()) {
            rect.y -= tabs.height;
            rect.height += tabs.height;
        }
        const side = rect.width >= 480 ? Math.min(176, Math.floor(rect.width * 0.27)) : 0;
        if (side) {
            scene._inventoryPortrait = new Portrait(new Rectangle(rect.x, rect.y, side, rect.height), title);
            scene.addWindow(scene._inventoryPortrait);
        }
        const list = new Grid(new Rectangle(rect.x + side, rect.y, rect.width - side, rect.height));
        list.setHelpWindow(scene._helpWindow);
        list.setHandler("ok", ok.bind(scene));
        list.setHandler("cancel", cancel.bind(scene));
        tabs.setItemWindow(list);
        list.setCategory(tabs.currentSymbol());
        scene.addWindow(list);
        return list;
    }

    Scene_Item.prototype.isBottomHelpMode = function() { return true; };
    Scene_Item.prototype.createCategoryWindow = function() {
        addTabs(this, ItemTabs, this.popScene);
    };
    Scene_Item.prototype.createItemWindow = function() {
        this._itemWindow = addGrid(this, BackpackGrid, this.itemWindowRect(), "Mochila", this.onItemOk, this.onItemCancel);
        if (!this._categoryWindow.needsSelection()) {
            this._categoryWindow.hide();
            this._categoryWindow.deactivate();
            this.onCategoryOk();
        }
    };

    Scene_Shop.prototype.createCategoryWindow = function() {
        const tabs = addTabs(this, SellTabs, this.onCategoryCancel);
        tabs.hide();
        tabs.deactivate();
    };
    Scene_Shop.prototype.createSellWindow = function() {
        this._sellWindow = addGrid(this, SellGrid, this.sellWindowRect(), "Vender", this.onSellOk, this.onSellCancel);
        this._sellWindow.hide();
        this._inventoryPortrait?.hide();
    };

    const createNumberWindow = Scene_Shop.prototype.createNumberWindow;
    Scene_Shop.prototype.createNumberWindow = function() {
        createNumberWindow.call(this);
        const shop = this;
        const numberWindow = this._numberWindow;
        const drawTotalPrice = numberWindow.drawTotalPrice;
        numberWindow.drawTotalPrice = function() {
            if (this._item && shop._commandWindow.currentSymbol() === "sell") {
                this.resetTextColor();
                this.drawText("Por unidade: " + this._price + " " + this._currencyUnit,
                    0, this.itemNameY() - this.lineHeight(), this.innerWidth);
                this.drawText("Total", 0, this.totalPriceY(), this.innerWidth);
            }
            drawTotalPrice.call(this);
        };
    };

    for (const [name, visible] of [
        ["commandSell", true], ["activateSellWindow", true],
        ["onCategoryCancel", false], ["onSellOk", false]
    ]) {
        const original = Scene_Shop.prototype[name];
        Scene_Shop.prototype[name] = function() {
            original.call(this);
            if (this._inventoryPortrait) this._inventoryPortrait.visible = visible;
        };
    }

    const equipLabels = {1:"Varinha", 4:"Traje", 5:"Acessório"};
    const statNames = ["PV máximos","PM máximos","Ataque","Defesa","Ataque mágico","Defesa mágica","Agilidade","Sorte"];
    const signed = value => value > 0 ? "+" + value : String(value);

    class LuliEquipGrid extends Window_ItemList {
        maxCols() { return Math.max(1, Math.floor(this.innerWidth / 63)); }
        itemHeight() { return 60; }
        makeItemList() {
            this._data = this._actor ? $gameParty.equipItems().filter(item =>
                item.etypeId === this._actor.equipSlots()[this._slotId] && this._actor.canEquip(item)) : [];
            if (this._actor?.equips()[this._slotId]) this._data.push(null);
        }
        drawItem(index) {
            const item = this.itemAt(index), r = this.itemLineRect(index);
            if (!item) {
                this.contents.fontSize = 15;
                this.drawText("Retirar", r.x, r.y, r.width, "center");
                return;
            }
            this.drawIcon(item.iconIndex, r.x + Math.floor((r.width - 32) / 2), r.y);
            this.contents.fontSize = 15;
            const rank = item.meta.LuliWand?.split(",")[0];
            this.drawText(rank ? "+" + rank : String($gameParty.numItems(item)), r.x, r.y + 26, r.width, "center");
        }
        callUpdateHelp() { if (this.active) this.preview?.(); }
        isEnabled() { return this.index() >= 0 && this.index() < this.maxItems(); }
    }

    class LuliEquipmentPanel extends Window_Base {
        text(text, x, y, width, size = 19, color = "#fff0e6", align = "left") {
            this.contents.fontSize = size;
            this.changeTextColor(color);
            this.drawText(text, x, y, width, align);
        }
        lineHeight() { return 27; }
        piece(item) {
            this.contents.clear();
            if (!item) {
                this.text("Retirar peça equipada", 0, 0, this.innerWidth);
                return;
            }
            this.drawIcon(item.iconIndex, 0, 0);
            this.text(item.name, 40, 1, this.innerWidth - 40, 20);
            const [rank, bonus] = String(item.meta.LuliWand || "").split(",");
            const bonusStat = {defesa:3, agilidade:6, sorte:7}[bonus?.replace("final_", "")];
            const extra = bonusStat == null ? 0 : item.params[bonusStat];
            let y = 37;
            item.params.forEach((value, id) => {
                if (!value || (id === bonusStat && extra)) return;
                this.text(statNames[id], 0, y, this.innerWidth - 65);
                this.text(signed(value), this.innerWidth - 65, y, 65, 19, "#fff0e6", "right");
                y += 25;
            });
            if (rank && extra) {
                this.contents.fillRect(0, y + 3, this.innerWidth, 29, "#20382f");
                this.text("Adicional · " + statNames[bonusStat], 8, y + 3, this.innerWidth - 76, 17, "#a9ebc1");
                this.text(signed(extra), this.innerWidth - 65, y + 3, 57, 18, "#a9ebc1", "right");
            }
        }
        stats(actor, preview) {
            this.contents.clear();
            const face = ImageManager.loadFace(actor.faceName());
            const contents = this.contents;
            face.addLoadListener(() => {
                if (this.contents !== contents || !contents.canvas) return;
                const index = actor.faceIndex();
                contents.blt(face, index % 4 * 144, Math.floor(index / 4) * 144, 144, 144, 0, 0, 77, 77);
            });
            this.text(actor.name(), 84, 7, this.innerWidth - 84, 21);
            this.text("Nível " + actor.level, 84, 35, this.innerWidth - 84, 17, gold);
            this.text("Atributos da Luli", 0, 90, this.innerWidth, 22);
            this.text("Atual", this.innerWidth - 133, 123, 42, 15, gold, "right");
            this.text("Com a troca", this.innerWidth - 88, 123, 88, 15, gold, "right");
            for (let id = 2; id < 8; id++) {
                const y = 151 + (id - 2) * 43;
                const current = actor.param(id), next = preview?.param(id) ?? current;
                this.contents.fillRect(0, y + 32, this.innerWidth, 1, "#493b50");
                this.text(statNames[id], 0, y, this.innerWidth - 135);
                this.text(String(current), this.innerWidth - 133, y, 42, 19, "#fff0e6", "right");
                if (next !== current) this.text("→ " + next + " (" + signed(next - current) + ")",
                    this.innerWidth - 88, y, 88, 16, next > current ? "#a3e8b5" : "#f7adba", "right");
            }
        }
    }

    class LuliEquipmentHeading extends LuliEquipmentPanel {
        updatePadding() { this.padding = 6; }
        lineHeight() { return 22; }
    }

    class LuliEquipmentTabs extends Window_Command {
        maxCols() { return 3; }
        makeCommandList() {
            const actor = $gameActors.actor(1);
            actor.equipSlots().forEach((type, slot) => {
                if (equipLabels[type]) this.addCommand(equipLabels[type], "slot", actor.isEquipChangeOk(slot), slot);
            });
        }
        drawItem(index) {
            const r = this.itemLineRect(index), actor = $gameActors.actor(1);
            const item = actor.equips()[this._list[index].ext];
            this.resetTextColor();
            this.changePaintOpacity(this.isCommandEnabled(index));
            this.contents.fontSize = 17;
            if (item) this.drawIcon(item.iconIndex, r.x, r.y + (r.height - 32) / 2);
            this.drawText(this.commandName(index), r.x + 34, r.y, r.width - 34);
            this.changePaintOpacity(true);
        }
    }

    class LuliEquipButton extends Window_Command {
        makeCommandList() { this.addCommand("Equipar", "equip", false); }
        itemTextAlign() { return "center"; }
    }

    const makeEquip = Scene_Equip.prototype.create;
    Scene_Equip.prototype.create = function() {
        if ($gameParty.menuActor()?.actorId() !== 1) return makeEquip.call(this);
        this._luliEquipment = true;
        Scene_MenuBase.prototype.create.call(this);
        const y = this.buttonAreaBottom(), h = Graphics.boxHeight - y, w = Graphics.boxWidth;
        const left = Math.floor(w * 0.59);
        this._slots = new LuliEquipmentTabs(new Rectangle(0, y, left, 64));
        this._grid = new LuliEquipGrid(new Rectangle(0, y + 98, left, 154));
        this._heading = new LuliEquipmentHeading(new Rectangle(0, y + 64, left, 34));
        this._piece = new LuliEquipmentPanel(new Rectangle(0, y + 252, left, h - 312));
        this._stats = new LuliEquipmentPanel(new Rectangle(left, y, w - left, h));
        this._equipButton = new LuliEquipButton(new Rectangle(0, y + h - 60, left, 60));
        for (const window of [this._slots,this._heading,this._grid,this._piece,this._stats,this._equipButton]) this.addWindow(window);
        this._grid._actor = this.actor();
        this._grid.preview = () => this.previewLuliEquip();
        this._slots.setHandler("slot", () => this.selectLuliSlot(this._slots.index()));
        this._slots.setHandler("cancel", () => this.popScene());
        this._grid.setHandler("ok", () => { this._equipButton.select(0); this._equipButton.activate(); });
        this._grid.setHandler("cancel", () => { this._slots.activate(); });
        this._equipButton.setHandler("equip", () => this.applyLuliEquip());
        this._equipButton.setHandler("cancel", () => this._grid.activate());
        this._equipButton.deactivate();
        this.selectLuliSlot(0);
    };

    Scene_Equip.prototype.selectLuliSlot = function(index) {
        this._slots.select(index);
        this._slots.deactivate();
        this._equipButton.deactivate();
        this._grid._slotId = this._slots.currentExt();
        this._grid.refresh();
        this._grid.setTopRow(0);
        this._heading.contents.clear();
        this._heading.text("Na mochila · " + this._slots.currentData().name, 0, 0, this._heading.innerWidth, 16, gold);
        this._grid.activate();
        this._grid.select(this._grid.maxItems() ? 0 : -1);
        this.previewLuliEquip();
    };

    Scene_Equip.prototype.previewLuliEquip = function() {
        const valid = this._grid.isEnabled();
        const item = valid ? this._grid.item() : null;
        const preview = valid ? JsonEx.makeDeepCopy(this.actor()) : null;
        if (preview) preview.forceChangeEquip(this._grid._slotId, item);
        if (valid) this._piece.piece(item);
        else {
            this._piece.contents.clear();
            this._piece.text("Nenhuma peça disponível.", 0, 0, this._piece.innerWidth);
        }
        this._stats.stats(this.actor(), preview);
        this._equipButton._list[0].name = !valid || item ? "Equipar" : "Retirar";
        this._equipButton._list[0].enabled = valid && this.actor().isEquipChangeOk(this._grid._slotId);
        this._equipButton.redrawItem(0);
    };

    Scene_Equip.prototype.applyLuliEquip = function() {
        const item = this._grid.item();
        const slot = this._grid._slotId;
        if (!this._equipButton.isCommandEnabled(0) ||
            (item && (!$gameParty.hasItem(item) || !this.actor().canEquip(item)))) {
            this._equipButton.deactivate();
            this._grid.activate();
            return;
        }
        this.actor().changeEquip(slot, item);
        SoundManager.playEquip();
        this._slots.refresh();
        this.selectLuliSlot(this._slots.index());
    };

    const equipPageButtons = Scene_Equip.prototype.needsPageButtons;
    Scene_Equip.prototype.needsPageButtons = function() {
        return !this._luliEquipment && equipPageButtons.call(this);
    };

    const updateEquip = Scene_Equip.prototype.update;
    Scene_Equip.prototype.update = function() {
        updateEquip.call(this);
        if (!this._luliEquipment || !TouchInput.isTriggered() || SceneManager.isSceneChanging()) return;
        const index = this._slots.hitIndex();
        if (index >= 0 && this._slots.isCommandEnabled(index)) this.selectLuliSlot(index);
        else if (!this._equipButton.active && this._equipButton.hitIndex() === 0 &&
            this._equipButton.isCommandEnabled(0)) this.applyLuliEquip();
    };

})();
