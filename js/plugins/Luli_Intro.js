/*:
 * @target MZ
 * @plugindesc v1.1 - Introdução cinematográfica de A Aventura de Luli.
 * @author Luli Engine
 * @param enabled
 * @text Exibir no Novo Jogo
 * @type boolean
 * @default true
 * @param allowSkip
 * @text Permitir pular
 * @type boolean
 * @default true
 * @param speed
 * @text Milissegundos por letra
 * @type number
 * @min 5
 * @max 200
 * @default 24
 * @param fadeFrames
 * @text Duração de cada fade (frames)
 * @type number
 * @min 1
 * @max 120
 * @default 22
 * @param zoom
 * @text Aproximação sutil da imagem
 * @type boolean
 * @default true
 * @param typeSe
 * @text Som de digitação
 * @type file
 * @dir audio/se/
 * @default LuliIntro_Tecla
 * @param typeVolume
 * @text Volume da digitação
 * @type number
 * @min 0
 * @max 100
 * @default 28
 * @param soundEvery
 * @text Som a cada N letras
 * @type number
 * @min 1
 * @max 20
 * @default 3
 * @param bgm
 * @text Música geral
 * @type file
 * @dir audio/bgm/
 * @default Scene1
 * @param bgmVolume
 * @text Volume da música
 * @type number
 * @min 0
 * @max 100
 * @default 48
 * @param subtitle
 * @text Subtítulo inicial
 * @default Entre mundos, além do tempo.
 * @param finalSubtitle
 * @text Subtítulo final
 * @default Um novo mundo. Uma nova vida. Uma antiga promessa.
 * @param scenes
 * @text Cenas (em ordem)
 * @type struct<LuliIntroScene>[]
 * @default []
 * @help
 * Exibe a introdução apenas ao escolher Novo Jogo. Continuar não a repete.
 * Enter/Z/espaço ou toque: revelar texto; depois, avançar.
 * Esc ou botão PULAR: entrar no mapa inicial (se permitido).
 * Texto de cada cena: linha em branco = nova página. Linhas longas quebram
 * automaticamente. Cenas adicionais podem ser criadas no F10.
 * O plugin não altera mapas, membros do grupo, eventos, saves nem economia.
 * Imagens: img/pictures/; BGM: audio/bgm/; SE: audio/se/.
 */
/*~struct~LuliIntroScene:
 * @param title
 * @text Título da cena
 * @type string
 * @param image
 * @text Ilustração
 * @type file
 * @dir img/pictures/
 * @param text
 * @text Texto (linha vazia = nova página)
 * @type note
 * @default ""
 * @param poem
 * @text Estilo poema (centralizado)
 * @type boolean
 * @default false
 * @param bgm
 * @text Música específica (vazio = música geral)
 * @type file
 * @dir audio/bgm/
 * @param speed
 * @text Milissegundos por letra (0 = geral)
 * @type number
 * @min 0
 * @max 200
 * @default 0
 */
(() => {
    'use strict';
    const p = PluginManager.parameters('Luli_Intro');
    const num = (v,d,min,max) => {const x=Number(v === undefined || v === '' ? d : v); return Number.isFinite(x)?Math.min(max,Math.max(min,x)):d;};
    const decode = (v,d) => {try{return typeof v === 'string'?JSON.parse(v):v??d;}catch(e){return d;}};
    const defaultScenes = [{"title":"O Domínio das Frutas","image":"LuliIntro_01","text":"\"Muito além das fronteiras do mundo que conhecemos, existia uma dimensão onde as leis da natureza eram diferentes.\\n\\nUm lugar onde as frutas possuíam vida, sentimentos e uma magia tão antiga quanto a própria existência.\\n\\nNesse mundo encantado, conhecido como o Domínio das Frutas, vivia uma jovem rainha chamada Luli.\"","poem":"false","bgm":"","speed":"0"},{"title":"Dois aventureiros","image":"LuliIntro_02","text":"\"Embora possuísse uma coroa, Luli nunca foi de permanecer em seu trono. Seu coração pertencia às aventuras, aos lugares desconhecidos e às pequenas maravilhas escondidas pelo mundo.\\n\\nAo seu lado estava Chris, seu fiel companheiro. Juntos, descobriram lugares impossíveis, enfrentaram grandes perigos e viveram histórias que jamais seriam esquecidas.\\n\\nMas nenhuma aventura os prepararia para aquilo que estava por acontecer.\"","poem":"false","bgm":"","speed":"0"},{"title":"O Rei Abóbora","image":"LuliIntro_03","text":"\"Nas profundezas de um imponente castelo, o Rei Abóbora dedicava sua existência a compreender os segredos do universo. Cientista brilhante e ambicioso, tornou-se obcecado pela existência de outras dimensões.\\n\\nPara ele, as fronteiras entre os mundos não eram limites.\\nEram portas que ainda não haviam sido abertas.\\n\\nEntretanto, sua fascinação pelo desconhecido acabou despertando forças que nem mesmo ele era capaz de controlar.\"","poem":"false","bgm":"","speed":"0"},{"title":"A última aventura","image":"LuliIntro_04","text":"\"Após um intenso confronto contra o Rei Abóbora, o castelo começou a desmoronar. Com as saídas destruídas e o tempo se esgotando, Luli encontrou um dos mecanismos dimensionais construídos pelo cientista.\\n\\nEra sua única esperança de escapar. Porém, o portal permitia a passagem de apenas uma pessoa por vez.\\n\\nLuli atravessaria primeiro.\\nChris viria logo depois.\\n\\nSeria uma separação de apenas alguns instantes...\\nOu assim acreditavam.\"","poem":"false","bgm":"","speed":"0"},{"title":"O segredo do tempo","image":"LuliIntro_05","text":"\"Existia, porém, algo que os dois desconheciam. O tempo não corria igualmente em todas as dimensões.\\n\\nUm minuto no Domínio das Frutas poderia representar meses, anos ou até mesmo uma vida inteira em outro mundo.\\n\\nA pequena distância entre os dois, ao atravessarem o portal, transformou-se em um imenso abismo temporal.\\n\\nLuli havia chegado cedo demais.\\nE Chris ainda estava a caminho.\"","poem":"false","bgm":"","speed":"0"},{"title":"Um mundo desconhecido","image":"LuliIntro_06","text":"\"Distante de seu domínio, Luli sentiu sua magia enfraquecer. Seus extraordinários poderes já não eram os mesmos, embora sua natureza encantada ainda a protegesse dos efeitos do envelhecimento.\\n\\nNaquele mundo, ela não possuía um castelo, súditos ou riquezas. Apenas a esperança de reencontrar seu companheiro.\\n\\nNão sabia onde ele apareceria.\\nNão sabia quanto tempo precisaria esperar.\\n\\nMas, enquanto esse dia não chegasse, havia um mundo inteiro para descobrir...\\nE uma nova vida para construir.\"","poem":"false","bgm":"","speed":"0"},{"title":"O sussurro do tempo","image":"LuliIntro_07","text":"\"Onde o tempo perde a razão,\\nduas almas seguem uma direção.\\nUma chega antes da primavera,\\noutra atravessa os séculos da espera.\\n\\nQuando a lua beijar o mar,\\ne uma antiga flor desabrochar,\\naquilo que os mundos ousaram separar,\\nnem mesmo a eternidade poderá apagar.\\n\\nNão temas os dias que irão passar,\\nnem as estrelas que irão se apagar.\\nPois quem carrega um lar no coração,\\njamais se perde em outra dimensão.\\n\\nO tempo pode separar dois caminhos,\\nmas não pode mudar seu destino.\"","poem":"true","bgm":"","speed":"35"}];
    const raw = decode(p.scenes,[]);
    const configs = Array.isArray(raw)&&raw.length?raw:defaultScenes;
    const scenes = configs.map(x=>decode(x,{})).filter(x=>x&&x.image).map(x=>({
        title:String(x.title||''), image:String(x.image),
        text:typeof decode(x.text,null)==='string'?decode(x.text,''):String(x.text||''),
        poem:String(x.poem)==='true', bgm:String(x.bgm||p.bgm||'Scene1'),
        speed:num(x.speed,0,0,200)||num(p.speed,24,5,200)
    }));
    const skip = p.allowSkip!=='false';
    const fade = num(p.fadeFrames,22,1,120);
    const se = {name:p.typeSe===undefined?'LuliIntro_Tecla':p.typeSe, volume:num(p.typeVolume,28,0,100),pitch:100,pan:0};
    const every = num(p.soundEvery,3,1,20);
    const musicVolume = num(p.bgmVolume,48,0,100);
    const font = 'Georgia, "Times New Roman", serif';
    const uiFont = 'Arial, sans-serif';
    const W = () => Graphics.width;
    const H = () => Graphics.height;
    class Scene_LuliIntro extends Scene_Base {
        create() {
            super.create();
            this._index=0; this._page=0; this._shown=0; this._clock=0; this._age=0; this._inputLock=12; this._phase='in'; this._transition=fade; this._final=false; this._music='';
            this._images=scenes.map(s=>ImageManager.loadPicture(s.image));
            if(se.name&&se.volume) AudioManager.loadStaticSe(se);
            // Separate native PIXI text from the illustration and transition layers.
            this._bg=new PIXI.Graphics(); this.addChild(this._bg);
            this._art = new Sprite(); this._art.anchor.set(.5,.5); this.addChild(this._art);
            this._panel = new PIXI.Graphics(); this.addChild(this._panel);
            this._headText=this.makeText(); this._counterText=this.makeText();
            this._skipText=this.makeText(); this._hintText=this.makeText();
            this._bodyText=this.makeText(); this._subtitleText=this.makeText();
            this._measure=new Bitmap(1,1);
            this._veil = new PIXI.Graphics(); this._veil.beginFill(0x0c0b14); this._veil.drawRect(0,0,W(),H()); this._veil.endFill(); this.addChild(this._veil);
            this.layout();
        }
        makeText() {
            const t=new PIXI.Text('',{fontFamily:'Arial',fontSize:16,fill:0xffffff,align:'center'});
            t.anchor.set(.5,0);this.addChild(t);return t;
        }
        putText(t,value,x,y,width,size,color,opts={}) {
            t.style.fontFamily=opts.serif?'Georgia, Times New Roman, serif':'Arial, sans-serif';
            t.style.fontSize=size;t.style.fill=color;t.style.fontWeight=opts.bold?'bold':'normal';
            t.style.fontStyle=opts.italic?'italic':'normal';t.style.align=opts.left?'left':'center';
            t.style.lineHeight=opts.lineHeight||Math.round(size*1.29);t.style.wordWrap=false;
            t.anchor.set(opts.left?0:.5,0);t.position.set(x,y);t.scale.set(1,1);t.text=value;
            if(t.width>width)t.scale.x=width/t.width;
            t.visible=!!value;
        }
        rect(g,x,y,w,h,color){g.beginFill(color);g.drawRect(x,y,w,h);g.endFill();}
        layout() {
            this._margin=Math.max(22,Math.round(W()*.055));
            this._artBottom=Math.round(H()*.625); this._artTop=8;
            this._headingY=this._artBottom+9; this._bodyY=this._headingY+34;
            this._footerY=H()-42; this._fontSize=Math.max(16,Math.min(25,Math.floor(H()*.039)));
            this._lineHeight=Math.round(this._fontSize*1.29);
            this._maxLines=Math.max(1,Math.floor((this._footerY-this._bodyY-5)/this._lineHeight));
            this._skipRect={x:W()-this._margin-128,y:this._footerY+3,w:128,h:34};
            this._bg.clear();this.rect(this._bg,0,0,W(),H(),0x11101a);
        }
        start() {
            super.start();
            this.openScene(0); this._veil.alpha=1;
            Input.clear();TouchInput.clear();
        }
        wrap(text,bitmap) {
            const result=[];
            for(const para of text.split(/\r?\n/)) {
                let line='';
                for(const word of para.trim().split(/\s+/).filter(Boolean)) {
                    const next=line?line+' '+word:word;
                    if(line&&bitmap.measureTextWidth(next)>W()-2*this._margin-4) {result.push(line);line=word;} else line=next;
                }
                result.push(line);
            }
            return result;
        }
        openScene(index) {
            this._index=index;this._page=0;this._age=0;
            const s=scenes[index]; const b=this._measure;
            b.fontFace=font;b.fontSize=this._fontSize;b.fontItalic=s.poem;b.fontBold=false;
            this._pages=[];
            for(const chunk of s.text.trim().split(/\r?\n\s*\r?\n/)) {
                const lines=this.wrap(chunk,b);
                for(let i=0;i<lines.length;i+=this._maxLines) this._pages.push(lines.slice(i,i+this._maxLines));
            }
            if(!this._pages.length)this._pages=[['']];
            this._art.bitmap=this._images[index];this.fitArt();
            if(s.bgm!==this._music){this._music=s.bgm;if(s.bgm&&musicVolume) AudioManager.playBgm({name:s.bgm,volume:musicVolume,pitch:100,pan:0});else AudioManager.stopBgm();}
            this.openPage();
        }
        fitArt() {
            const b=this._art.bitmap;if(!b||!b.width||!b.height)return;
            const h=this._artBottom-this._artTop;
            const base=Math.min(W()/b.width,h/b.height)/(p.zoom==='false'?1:1.028);
            const scale=base*(p.zoom==='false'?1:1+.028*Math.min(1,this._age/900));
            this._art.scale.set(scale,scale);this._art.x=W()/2;this._art.y=this._artTop+h/2;
        }
        openPage() {
            this._shown=0;this._clock=0;this._soundCount=0;
            this._lines=this._pages[this._page];this._chars=this._lines.map(t=>Array.from(t));
            this._total=this._chars.reduce((n,a)=>n+a.length,0);this._inputLock=7;
            this.drawPanel();this.drawText();
        }
        drawPanel() {
            const g=this._panel,s=scenes[this._index],m=this._margin;
            g.clear();this.rect(g,0,this._artBottom,W(),H()-this._artBottom,0x11101a);
            this.rect(g,m,this._artBottom+2,W()-2*m,1,0x83694e);
            const head=this._final?(p.subtitle||'Entre mundos, além do tempo.'):String(this._index+1).padStart(2,'0')+'  /  '+s.title.toUpperCase();
            this.putText(this._headText,head,W()/2,this._headingY,W()-2*m,15,0xd9b783,{bold:true});
            this.rect(g,m,this._footerY-4,W()-2*m,1,0x4b3a40);
            this.putText(this._counterText,this._final?'FIM DA INTRODUÇÃO':`CENA ${this._index+1}/${scenes.length}  ·  ${this._page+1}/${this._pages.length}`,m,this._footerY+11,180,13,0xbcaeae,{left:true});
            const r=this._skipRect;
            if(skip){this.rect(g,r.x,r.y,r.w,r.h,0x302634);this.rect(g,r.x,r.y,r.w,1,0x987858);}
            this.putText(this._skipText,skip?'PULAR  ›':'',r.x+r.w/2,r.y+8,r.w-8,14,0xebd8be);
        }
        drawText() {
            const m=this._margin,s=scenes[this._index],w=W()-2*m;
            if(this._final){
                this.putText(this._bodyText,'A Aventura de Luli',W()/2,this._bodyY+2,w,Math.min(48,Math.floor(H()*.075)),0xf0d19a,{serif:true,bold:true});
                this.putText(this._subtitleText,p.finalSubtitle||'Um novo mundo. Uma nova vida. Uma antiga promessa.',W()/2,this._bodyY+64,w,22,0xe6d4dc,{serif:true,italic:true});
            } else {
                let remaining=this._shown;const y=this._bodyY+Math.max(0,Math.floor((this._maxLines-this._lines.length)*this._lineHeight/2));
                const lines=this._chars.map(chars=>{const t=chars.slice(0,Math.max(0,remaining)).join('');remaining-=chars.length;return t;});
                this.putText(this._bodyText,lines.join('\n'),W()/2,y,w,this._fontSize,s.poem?0xf4dfbc:0xf4eee5,{serif:true,italic:s.poem,lineHeight:this._lineHeight});
                this._subtitleText.visible=false;
            }
            const hint=this._final?'Toque / Enter para começar  ›':this._shown>=this._total?'Toque / Enter para continuar  ›':'Toque / Enter para revelar';
            const left=m+185,right=skip?this._skipRect.x-8:W()-m;
            this.putText(this._hintText,hint,(left+right)/2,this._footerY+10,Math.max(1,right-left),14,0xd9c7ab);
        }
        advance() {
            if(this._final){this.finish();return;}
            if(this._shown<this._total){this._shown=this._total;this.drawText();this._inputLock=7;return;}
            if(this._page+1<this._pages.length){this._page++;this.openPage();return;}
            this._phase='out';this._transition=0;this._inputLock=8;
        }
        finish() {
            if(this._phase==='finish')return;
            this._phase='finish';this._transition=0;AudioManager.fadeOutBgm(fade/60);
        }
        update() {
            super.update();this._age++;this.fitArt();if(this._inputLock>0)this._inputLock--;
            if(this._phase==='in'){
                this._transition--;this._veil.alpha=Math.max(0,this._transition/fade);
                if(this._transition<=0){this._phase='read';this._inputLock=6;}return;
            }
            if(this._phase==='out'||this._phase==='finish'){
                this._transition++;this._veil.alpha=Math.min(1,this._transition/fade);
                if(this._transition>=fade){
                    if(this._phase==='finish'){AudioManager.stopBgm();Input.clear();TouchInput.clear();SceneManager.goto(Scene_Map);return;}
                    if(this._index+1<scenes.length)this.openScene(this._index+1);
                    else {this._final=true;this._shown=this._total;this.drawPanel();this.drawText();}
                    this._phase='in';this._transition=fade;
                }return;
            }
            if(this._inputLock===0){
                const tap=TouchInput.isTriggered(),r=this._skipRect;
                const hit=tap&&TouchInput.x>=r.x&&TouchInput.x<r.x+r.w&&TouchInput.y>=r.y&&TouchInput.y<r.y+r.h;
                if(skip&&(Input.isTriggered('cancel')||hit)){this.finish();return;}
                if(tap||Input.isTriggered('ok')){this.advance();return;}
            }
            if(!this._final&&this._shown<this._total){
                this._clock+=1000/60;const interval=scenes[this._index].speed;let changed=false;
                while(this._clock>=interval&&this._shown<this._total){this._clock-=interval;this._shown++;this._soundCount++;changed=true;}
                if(changed){if(se.name&&se.volume&&this._soundCount>=every){this._soundCount%=every;AudioManager.playStaticSe(se);}this.drawText();}
            }
        }
        terminate() {
            super.terminate();AudioManager.stopBgm();
            // Do not destroy cached illustration textures. SceneManager owns the display tree.
            this._art.bitmap=null;
            this._measure.destroy();

        }
    }
    window.Scene_LuliIntro=Scene_LuliIntro;
    const original=Scene_Title.prototype.commandNewGame;
    Scene_Title.prototype.commandNewGame=function(){
        if(p.enabled==='false'||!scenes.length){original.call(this);return;}
        DataManager.setupNewGame();this._commandWindow.close();this.fadeOutAll();SceneManager.goto(Scene_LuliIntro);
    };
})();
