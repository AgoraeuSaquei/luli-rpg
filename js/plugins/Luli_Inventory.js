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
})();
