import { chapterOpen, nextEncounter, unlocked, encounter } from './campaign.js';
import { ru, t as tr, fx } from './sound.js';
import { difficulties, names as generals } from './words.js';
import { data, cast, prologue, endings } from './chronicle.js';

// A scoped atlas stays mounted between battles so the terrain buffers survive.
export function makeAtlas(host, journey, { save, fight, leave, options, settings }) {
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
:host{--paper:#f4e4c3;--black:#211e19;--red:#972f20;--gold:#efc67c;--line:#79553560}
*{box-sizing:border-box}
:host{background:var(--black);color:var(--black);margin:0;font:16px/1.46 Georgia,'Times New Roman',serif}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0}
button:disabled{opacity:.6;cursor:default}
button:focus-visible,a:focus-visible{outline:3px solid #3288a6;outline-offset:3px}
button:hover:not(:disabled){color:var(--gold)}
h1,h2,h3,h4,p,figure,blockquote{margin:0}
#app{display:flex;height:100dvh;flex-direction:column;min-height:460px}
.bar,nav,.controls,.brand,.line,.buttons,.foot{display:flex;align-items:center}
.bar,nav,.controls,.line,.foot{justify-content:space-between}
.bar{color:var(--paper);background:#211e19;padding:11px 23px;gap:12px;border-bottom:1px solid #b48e5f66}
.brand{gap:12px}
.brand strong{font-size:clamp(21px,2.65vw,34px);font-weight:normal;line-height:1}
.brand small{display:block;font:10px Arial;letter-spacing:2px;color:#d2bd94;margin-top:4px}
.seal{font-size:29px;background:#a53621;line-height:1;border:2px solid #e6a578;outline:1.5px solid #a53621;padding:4px;transform:rotate(-5deg);color:#f4d5ae}
.buttons{gap:18px;font:600 14px Arial}
.story{color:#f4d8a2;padding:10px 14px;border:1px solid #e9c69688}
nav{gap:4px;padding:0 1%;overflow:auto;scrollbar-width:thin;color:#d7c8ae;background:#302c24;font-size:clamp(13px,1.31vw,18px);z-index:3}
nav button{flex:1;white-space:nowrap;padding:13px 12px;border-bottom:3px solid transparent}
nav button.active{background:#4a3b2a;color:#ffdf9c;border-color:#d88840}
nav button b{margin-right:9px;font-weight:normal;color:var(--gold)}
main{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) clamp(296px,25vw,390px)}
#view{overflow:hidden;position:relative;isolation:isolate;touch-action:none;cursor:grab;background:#b3a17d;user-select:none}
#view:active{cursor:grabbing}
canvas,#spots,#shade{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#shade{box-shadow:inset 0 0 65px #2617018c,inset 0 0 12px #190d08a6;mix-blend-mode:multiply}
#spots{overflow:hidden}
.marker{position:absolute;display:flex;flex-direction:column;align-items:center;transform:translate(-50%, -100%) translateY(15px);pointer-events:auto;filter:drop-shadow(1px 3px 3px #37221373);width:max-content;color:#fff4dc}
.marker span{font:600 clamp(11px,1.07vw,15px)/1.2 Arial;letter-spacing:.025em;padding:5px 8px;border:1px solid #f0d8a880;background:#2c261ff5;box-shadow:0 0 0 1px #413426;margin-bottom:6px;white-space:nowrap}
.marker.boss span{background:#842619}
.marker:hover span,.marker.selected span{background:#fff3cf;color:#32261b;outline:1px solid #372315}
.marker i{display:grid;place-items:center;border:2px solid #f9e3b9;outline:2px solid #2b1d12;background:#201b17;width:30px;height:30px;border-radius:50%;color:#f7dfb4;font:18px/1 Georgia;position:relative}
.marker.boss i{outline-color:#75190c;background:#9d2e1a}
.marker.done i{background:#395144}
.marker.selected i{background:#aa361d;outline:2px solid #4b170e}
.marker.selected i:after,.marker.next i:after{content:'';position:absolute;inset:-6px;border-radius:100%;border:2px solid #ffd282;animation:pulse 2.2s infinite}
@keyframes pulse{to{transform:scale(1.6);opacity:0}}
.marker.selected,.marker:hover{z-index:2}
.controls{position:absolute;bottom:14px;left:14px;right:14px;gap:10px;pointer-events:none}
.controls>div,.controls>button,#status{background:#241f19ef;color:#f5dfb4;border:1px solid #c4a974;box-shadow:0 2px 12px #29171055;pointer-events:auto;display:flex}
.controls button{font:bold 22px Georgia;padding:5px 10px;min-width:40px;height:41px;display:grid;place-items:center}
.controls button+button{border-left:1px solid #dcb87852}
.controls #trail{font:600 13px Arial;max-width:65%}
#status{position:absolute;top:12px;left:50%;transform:translateX(-50%);font:13px Arial;letter-spacing:.04em;max-width:96%;padding:9px 16px;text-align:center;pointer-events:none;white-space:nowrap}
#status:empty{display:none}
#panel{background:linear-gradient(100deg,#b58a4a37,transparent 12%,transparent 80%,#a7804040),var(--paper);box-shadow:-5px 0 18px #27160544;z-index:2;overflow:auto;scrollbar-width:thin;padding:clamp(14px,1.6vw,25px);border-left:3px double #6b5132;display:flex;flex-direction:column;gap:12px}
.eyebrow{font:bold 11px/1.4 Arial;letter-spacing:.12em;color:var(--red);text-transform:uppercase}
#panel .portrait{position:relative;align-self:center;width:min(100%,30vh);min-height:145px;max-width:295px;aspect-ratio:1;flex:none}
.portrait{background-size:200% 200%;box-shadow:0 0 0 1px #654527,0 0 0 4px #ecd6ac,0 0 0 5px #65452780;margin:5px}
#panel h2{font-weight:normal;line-height:1.08;font-size:clamp(30px,2.9vw,42px)}
#panel h3{font-weight:normal;color:#873421;font-size:19px}
#panel p{font-size:clamp(15px,1.14vw,18px)}
#panel .move{padding-top:10px;border-top:1px solid var(--line);font:14px/1.5 Arial}
.action{background:#902f1c;color:#fff3d8;padding:12px 16px;font:600 15px/1.25 Arial;width:100%;box-shadow:inset 0 0 0 3px #902f1c,inset 0 0 0 4px #ffd8a440}
#panel .base{margin-top:auto}
#panel button.link{font:600 14px Arial;padding:9px 0;color:#823320;text-decoration:underline;text-underline-offset:3px}
#panel .base small{font:12px/1.3 Arial;color:#66533c;display:block;margin-top:9px}
.foot{gap:12px;font:12px/1.3 Arial;color:#deceaf;padding:10px 18px}
.foot button{color:var(--gold)}
dialog{background:var(--paper);color:#30221a;border:1px solid #795535;max-height:91dvh;width:min(900px,95vw);padding:0;scrollbar-width:thin;box-shadow:0 15px 90px #100d07aa}
dialog::backdrop{background:#181410bb}
dialog .bar{position:sticky;top:0;z-index:3}
dialog .bar button{font:30px Georgia}
#book{padding:24px clamp(16px,4vw,56px) 36px;font-size:18px}
#book h2{font:normal clamp(32px,4vw,45px)/1.1 Georgia;letter-spacing:-.03em;margin:10px 0 16px}
#book p{margin-bottom:14px}
#book h3{font-size:24px;font-weight:normal;margin-bottom:5px}
#book article{display:grid;grid-template-columns:25% 1fr;gap:5%;padding:24px 0 14px;border-top:1px solid var(--line)}
#book .portrait{aspect-ratio:1}
#book blockquote{font-style:italic;font-size:23px;color:#843222;margin-bottom:14px}
#book .mini{font:15px/1.5 Arial}
#book summary{color:#843222;cursor:pointer;font-weight:bold}
details{margin:12px 0}
#book .index{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:20px}
#book .index button{padding:7px 10px;border:1px solid var(--line);font:14px Arial}
#book .index button:hover,#book .index button.active{background:#2b231c;color:#f5dfb4}
@media(max-width:830px){
.bar{padding:10px 14px}.buttons{font-size:12px;gap:10px}.story{padding:8px}.brand small{font-size:9px}
main{grid-template-columns:1fr;grid-template-rows:minmax(300px,1fr) auto}
#app{min-height:690px}
#panel{display:grid;grid-template-columns:min(25vw,135px) 1fr;gap:8px 18px;max-height:33dvh;min-height:218px;padding:13px;align-content:start;border:none;border-top:3px double #6b5132}
#panel .portrait{width:calc(100% - 10px);min-height:0;grid-column:1;grid-row:1/4;align-self:start}
#panel .line,#panel .name,#panel .bio{grid-column:2}
#panel .move,#panel .base{grid-column:1/-1}
#panel h2{font-size:25px}#panel h3{font-size:16px}#panel p,.eyebrow{font-size:14px}
#panel .eyebrow{font-size:10px}
.foot{font-size:11px}.foot>span:first-child,.foot .demo{display:none}
.marker span{font-size:10px;max-width:102px;white-space:normal;padding:4px}
.marker i{width:24px;height:24px;font-size:15px}
.controls{bottom:9px;left:9px;right:9px}.controls button{height:35px;min-width:34px;padding:4px 7px}
#status{font-size:11px;padding:7px 10px}
#book article{display:block}#book .portrait{width:35%;float:left;margin:5px 18px 8px 5px}
}
#panel .base{position:sticky;bottom:-10px;background:#f4e4c3;box-shadow:0 -5px 8px #f4e4c3;padding:6px 0 10px}
#panel .base small{display:none}
#panel .portrait{width:min(100%,25vh)}
#panel{padding-bottom:10px}
#panel .bio{line-height:1.33}
#panel .move{line-height:1.38}
#panel .eyebrow{line-height:1.2}
#panel .name h3{font-size:17px}
#panel .portrait{animation:enter .36s ease-out}
@keyframes enter{from{opacity:.45;transform:translateY(-5px)}}
.memo{position:absolute;pointer-events:auto;transform:translate(-50%,-50%) rotate(-7deg);outline:1px solid #6b3416;color:#702414;background:#f1c16a;border:2px solid #fff4c9;width:28px;height:29px;font-size:18px;line-height:1;animation:shine 2.8s ease-in-out infinite}
.memo:hover:not(:disabled){color:#5e200d;background:#ffde8e}
.memo.found{color:#f6e5b4;background:#74301b;animation:none}
@keyframes shine{0%,100%{box-shadow:0 0 4px #fffad7}50%{box-shadow:0 0 0 5px #ffda804d,0 0 16px 4px #fff3b9}}
@media(max-width:830px){#panel .portrait{width:calc(100% - 10px)}#panel .base{position:static}.memo{font-size:14px;width:22px;height:23px}}

#view{background:#aaa593}
#shade{box-shadow:inset 0 0 65px #28170861,inset 0 0 12px #190d0890}
.marker i{transition:transform .2s}
.marker:hover i{transform:scale(1.22)}
.marker.overview span{font:600 clamp(11px,1.1vw,16px) Arial;padding:4px 7px}
.marker.overview i{font-weight:bold}
.marker.overview.selected i:after{animation:none;border-color:#fff1c3}
#atlas{font:600 13px Arial}
#atlas[aria-pressed=true]{color:#ffc45c}
#hint{position:absolute;left:14px;top:14px;padding:8px 12px;pointer-events:none;background:#f7e9ccec;color:#4d321d;font:600 13px Arial;box-shadow:0 1px 6px #362a1b44;border-left:3px solid #912516}
#hint:empty{display:none}
#view.inspect{cursor:crosshair}
#status{z-index:3}
#view .controls{z-index:3}
#panel .base{box-shadow:0 -6px 10px #f4e4c3}
#view .marker.done:not(.selected) span{background:#354539}
#view .marker.done:not(.selected):hover span{color:var(--paper)}
@media(max-width:540px){.controls #trail{font-size:11px;max-width:46%}#atlas{font-size:11px}.marker.overview span{font-size:10px;padding:3px;letter-spacing:0}#hint{font-size:11px;top:8px;left:8px;max-width:82%}.controls{gap:3px}.controls button{min-width:30px}}
.foot #activate{text-decoration:underline;text-underline-offset:3px;text-decoration-color:#bf9855}
.foot button:hover{color:#fff5d2}
.foot #activate:disabled{opacity:.48}
@media(max-width:540px){.foot{padding:9px;gap:7px}.foot>span,.foot #reset{white-space:nowrap}.marker span{max-width:85px}}
 :host{display:block;position:fixed;inset:0;overflow:auto;z-index:100;background:#211e19}
 :host([hidden]),[hidden]{display:none!important}
 .bar{flex-wrap:wrap}
 nav button:disabled{opacity:.59}
 .marker.locked:not(.selected,.current) span,.marker.locked:not(.selected,.current) i{background:#4e4639}
 .marker.locked:not(.selected,.current) i{outline-color:#584929}
 .marker.locked:not(.selected,.current){opacity:.88}
 .foot{flex-wrap:wrap;gap:6px}
 #view .marker.locked:not(.selected):hover span{background:#fff3cf;color:#32261b}
 #panel .base small{display:block;font-size:12px;text-align:center;margin:0 0 7px}
 #panel .base{padding-bottom:5px}
 @media(min-width:831px) and (max-height:780px){
 #panel{gap:9px;padding:14px 17px 10px}#panel .portrait{width:min(21.5vh,175px);min-height:110px}#panel h2{font-size:30px}
 }
 #panel .base button:disabled{background:#574b3f;box-shadow:none;opacity:.92}
 #panel .base .link{display:block;margin:auto;padding:3px 0 8px}
 #panel .move blockquote{margin:8px 0;font:italic 16px Georgia;color:#76311d}
 #book .action{margin-top:9px}
 #book article{grid-template-columns:24% 1fr}
 #panel .move{padding-bottom:6px}
 .buttons button{white-space:nowrap}
 #panel .bio,#panel .move{overflow-wrap:anywhere}
 @media(max-width:540px){.brand small{display:none}.brand{gap:6px}.brand strong{font-size:18px}.bar{gap:4px;padding:8px}.brand .seal{font-size:18px}.story{padding:6px 4px}.buttons{font-size:11px;gap:7px}#panel .base{position:sticky;bottom:-11px}#panel .base small{font-size:11px}.foot{font-size:10px}#panel .action{padding:10px}#panel{max-height:37dvh}}
 @media(max-height:540px) and (min-width:650px){#app{min-height:390px}main{grid-template-columns:minmax(0,1fr) 265px;grid-template-rows:1fr}#panel{display:flex;max-height:none}#panel .portrait{width:100px}.bar{padding:4px 10px}.foot{padding:5px 10px}nav button{padding:6px}}
</style>
<div id="app">
<header class="bar"><div class="brand"><div class="seal">五</div><div><strong>Пятая точка</strong><small>SILHOUETTE WARS</small></div></div><div class="buttons"><button id="leave">‹ Меню</button><button id="prologue">Сюжет</button><button class="story" id="chapter">Свиток главы</button></div></header>
<nav id="tabs"></nav><main>
<div id="view" tabindex="0" aria-label="Карта провинций. Перемещение стрелками, масштаб плюсом и минусом."><canvas id="map"></canvas><div id="shade"></div><div id="spots"></div><div id="hint" role="status"></div><div id="status" role="status"></div>
<div class="controls"><div><button id="minus" aria-label="Отдалить">−</button><button id="home" aria-label="Вернуть карту к центру" title="Вернуть карту к центру">⌖</button><button id="plus" aria-label="Приблизить">+</button><button id="atlas" aria-pressed="false">Весь путь</button></div>
<button id="trail">К цели</button></div>
</div>
<aside id="panel"></aside></main>
<footer class="foot"><span>Коснись земли, чтобы найти печать</span><button id="activate"></button><span><span id="count">Печати 0/5</span></span><button id="options">Настройки боя</button></footer></div>
<dialog id="scroll"><div class="bar"><span>Пятая точка &nbsp; / &nbsp; Походный свиток</span><button id="exit" aria-label="Закрыть">×</button></div><div id="book"></div></dialog>
`;
let active=false, animation;

const $=id=>root.getElementById(id), view=$('view'), screen=$('map'), c=screen.getContext('2d');
const names=!ru?[
 ['Mill','Belfry','Granaries','Kaede Manor'],['Quarry','Shizu Shrine','Hanging Bridge','Goro Gate'],
 ['Pier','Stilt Village','Free Port','Uzu Castle'],['Snow Post','Archive','Fox Trail','Kasumi Shrine'],['South Gate','Town Hall','Pond Garden','Aya Palace']
]:[['Мельница','Звонница','Амбары','Усадьба Каэдэ'],['Каменоломня','Храм Сидзу','Висячий мост','Врата Горо'],['Пристань','Свайный посёлок','Вольная гавань','Замок Удзу'],['Станция в снегах','Архив','Лисья тропа','Храм Касуми'],['Южный караул','Ратуша','Сад у пруда','Дворец Аи']];
const points=[[[201,470],[377,230],[574,480],[801,271]],[[168,389],[408,182],[563,476],[799,332]],[[201,473],[384,255],[638,480],[794,229]],[[202,385],[429,181],[544,491],[778,289]],[[197,493],[361,240],[661,477],[801,245]]];
const places=!ru?[
 ['CRANE VALLEY','LAKE COUNTRY','稲田'],['AKA RIDGE','BLACK RIDGE','石門'],['NAGARA RIVER','MOON BAY','大河'],['SNOW RIDGE','CLOUD ROAD','雲峰'],['FIVE WARDS','PALACE MOAT','都']
]:[['ДОЛИНА ЖУРАВЛЕЙ','ОЗЁРНЫЙ КРАЙ','稲田'],['ХРЕБЕТ АКА','ЧЁРНАЯ ГРЯДА','石門'],['РЕКА НАГАРА','ЗАЛИВ ЛУНЫ','大河'],['СНЕЖНЫЙ КРЯЖ','ОБЛАЧНЫЙ ПУТЬ','雲峰'],['ПЯТЬ КВАРТАЛОВ','РОВ ДВОРЦА','都']];
const chapters=['I','II','III','IV','V'], W=1000,H=700,TAU=Math.PI*2;
const min=Math.min,max=Math.max,floor=Math.floor,cos=Math.cos,sin=Math.sin,abs=Math.abs,sqrt=Math.sqrt,clamp=(x,l=0,h=1)=>min(h,max(l,x)),lerp=(a,b,u)=>a+(b-a)*u;
function random(seed){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}
const rng=random(581),table=Float32Array.from({length:65536},()=>rng()*2-1);
function noise(x,y){
 const X=floor(x),Y=floor(y),k=(X&255)+((Y&255)<<8);
 let a=x-X,b=y-Y;a=a*a*(3-2*a);b=b*b*(3-2*b);
 return lerp(lerp(table[k],table[(k+1)&65535],a),lerp(table[(k+256)&65535],table[(k+257)&65535],a),b);
}
function fb(x,y){return noise(x,y)*.56+noise(x*2.18+2,y*2.18)*.25+noise(x*5,y*5+6)*.13+noise(x*11,y*11)*.06}
const surface=[],tiles=[],scale=1.44;
const river=(x,i)=>[390+sin(x*.01+1)*65+sin(.021*x)*19,338+cos(.008*x)*63,350+sin(x*.009)*64+sin(.024*x)*28,325+sin(x*.012)*125,352+cos(x*.007)*73][i];
function make(i){
 if(tiles[i])return tiles[i];
 const t=document.createElement('canvas'),w=t.width=W*scale,h=t.height=H*scale,g=t.getContext('2d'),im=g.createImageData(w,h),data=im.data,alt=new Float32Array(w*h),surf=new Float32Array(w*h),rand=random(134+i);
 const strength=[.75,1.45,.69,1.63,.83][i], tint=[[0,0,-4],[1,-7,-9],[-8,-2,5],[0,5,16],[-4,-4,-2]][i];
 for(let row=0,k=0;row<h;row++){
 const y=row/scale;
 for(let col=0;col<w;col++,k++){
 const x=col/scale, u=x+i*W,v=y+i*451;
 const warp=fb(u/114,v/114),r=fb(u/42,v/42),b=fb(u/248,v/248);
 const cy=(y-340)/275,cx=(x-500)/455;
 let inland=1-cx*cx-cy*cy+.65*warp+.43*b+.15*r;
 let near=1;
 for(let p=0;p<4;p++){
 const a=x-points[i][p][0],d=y-points[i][p][1];
 near=min(near,(a*a+d*d)/16000);
 }
 inland=max(inland,.32-near*.72+r*.12);
 const edge=min(x,W-x,y,H-y);
 inland=min(inland,(edge-60)/95+warp*.35);
 const delta=abs(y-river(x,i)-r*14);
 const water=(delta-[4,2,35,3,8][i]*(1+warp*.68))/34;
 if(i===2)inland=min(inland,max(water,.19-near));
 else if(water<0)inland=min(inland,max(water,.06-near));
 const ridge=1-abs(fb(u/145+warp*.73,v/91+b*.64)*1.75);
 const mountains=max(0,.4+warp*.52+b*.42+r*.19+.17*noise(u/15,v/15));
 const height=clamp(inland*3.3)*(.08+clamp(inland)*.19+strength*(.18+near*.82)*mountains*(.21+ridge*ridge)*clamp(water+.3));
 alt[k]=inland>0?height:0;
 surf[k]=inland;
 }}
 const colors=[[210,180,130],[210,171,130],[198,177,142],[213,201,179],[208,174,133]];
 for(let row=0,k=0;row<h;row++){
 const y=row/scale;
 for(let col=0;col<w;col++,k++){
 const x=col/scale,u=x+i*W;
 const z=alt[k],a=surf[k];
 const grain=rand()+rand()-1, stain=fb(u/128,y/128)*26+noise(u/13,y/17)*4+noise(u/1.2,y/3)*6+grain*20;
 const cut=abs(((u+126)%343)-171.5),fold=cut<3?(cut-1.6)*7:0;
 let R,G,B,light=stain+fold;
 if(a<=0){
 const shore=clamp(1+a*3.6), band=(abs(a)*19)%1;
 const stripe=abs((y+3*sin(u*.055)+noise(u/45,y/35)*2)%6);
 const tone=shore*23-(band<.12?23*shore:0)-(stripe<1.08?10:0)+noise(u/80,y/60)*8;
 const border=clamp(min(x,W-x,y,H-y)/90);R=145+tone*border-tint[0]*(1-border);G=142+tone*border-tint[1]*(1-border);B=122+tone*border-tint[2]*(1-border);
 if(a>-.038)light-=35;
 }else{
 const dx=alt[k+1]-alt[k-1],dy=alt[k+w]-alt[k-w];
 const v=dx*33, j=dy*33;
 const slope=sqrt(1+v*v+j*j),dot=(.52*v+.77*j+.61)/slope;
 const dark=max(0,alt[k-9*w-7]-z)*120+max(0,alt[k-w*28-19]-z)*68||0;
 light+=clamp((dot-.49)*88,-96,51)-min(65,dark)+min(36,z*34);
 const iso=(z*19)%1;
 if(iso<min(.28,(abs(dx)+abs(dy))*14+.012))light-=20;
 if(iso<.08&&floor(z*19)%4===0)light-=13;
 if(dot<.36&&((x*.95+y*.55+z*48)%3.7)<.95)light-=22;
 if(a<.036)light-=52;
 else if(a<.09)light+=14;
 if(i===3&&z>.45)light+=32;
 const wood=clamp((noise(u/59,y/43)+z-.52)*2)*clamp(a*6);
 R=colors[i][0]-wood*37;G=colors[i][1]-wood*17;B=colors[i][2]-wood*9;
 }
 data[k*4]=R+light+tint[0];data[k*4+1]=G+light*.96+tint[1];data[k*4+2]=B+light*.86+tint[2];data[k*4+3]=255;
 }}
 g.putImageData(im,0,0);g.scale(scale,scale);
 function path(pts,stroke,line,fill){
 g.beginPath();for(let p of pts)g.lineTo(...p);
 if(fill){g.closePath();g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke()}
 }
 function land(x,y){return surf[floor(y*scale)*w+floor(x*scale)]>.12}
 const ink='#392818',faint='#46301da1';
 // Printed wave crests along the coast.
 for(let y=8;y<H;y+=9)for(let x=(y%2)*9;x<W;x+=18){
 if(surf[floor(y*scale)*w+floor(x*scale)]>-.15||noise((x+W*i)/93,y/43)<.37)continue;
 for(let a=3;a<10;a+=2.8){g.beginPath();g.arc(x,y,a,Math.PI,TAU);g.strokeStyle='#342b2150';g.lineWidth=.7;g.stroke()}
 }
 // Rice enclosures and street grids break up the contour lines.
 if(i===0||i===4)for(let j=0;j<(i?28:16);j++){
 const x=135+rand()*715,y=116+rand()*460;if(!land(x,y))continue;
 g.save();g.translate(x,y);g.rotate(noise(x*.012,y*.012)*.85);
 for(let l=-2;l<3;l++)for(let m=-2;m<3;m++){
 if(rand()<.18)continue;
 g.fillStyle=i?'#693c2490':'#c9972944';g.strokeStyle='#34241567';g.lineWidth=.6;
 g.fillRect(l*14,m*10,12,8);g.strokeRect(l*14,m*10,12,8);
 if(i){g.fillStyle='#edd3a860';g.fillRect(l*14,m*10,12,3)}
 }g.restore()
 }
 for(let j=0;j<130;j++){
 const x=rand()*940+30,y=rand()*610+45;if(!land(x,y)||noise(x/122+i*45,y/85)<.07)continue;
 for(let a=0;a<20;a++){
 const X=x+rand()*48-24,Y=y+rand()*33-16,s=2+rand()*3;
 if(!land(X,Y))continue;
 path([[X,Y],[X,Y-s*2.7]],faint,.9);
 for(let n=0;n<3;n++)path([[X-s*(1-n*.21),Y-s*n*.65],[X,Y-s*(1.7+n*.65)],[X+s*(1-n*.21),Y-s*n*.65]],null,0,i===1?'#792c17aa':'#333323b0');
 }}
 // Clusters of tiled roofs and a separate castle at each final stop.
 points[i].forEach(([x,y],idx)=>{
 for(let j=0;j<(idx===3?60:23);j++){
 const a=rand()*TAU,r=15+rand()*(idx===3?55:32),X=x+r*cos(a),Y=y+r*sin(a)*.68;
 if(!land(X,Y))continue;
 g.fillStyle='#e4ca9c';g.fillRect(X-4,Y,8,5);
 path([[X-6,Y+2],[X-3,Y-3],[X+3,Y-3],[X+6,Y+2]],ink,.6,'#513d28');
 }
 if(idx===3||idx===1){
 g.save();g.translate(x+25,y+30);g.scale(idx===3?1:.53,idx===3?1:.53);
 for(let l=0;l<4;l++){
 const s=23-l*3.6,Y=-l*10;
 path([[-s,Y+6],[-s,Y-5],[s,Y-5],[s,Y+6]],ink,1,'#ffebc9');
 for(let q=-s+2;q<s-1;q+=5){g.fillStyle=ink;g.fillRect(q,Y-3,1.5,7)}
 path([[-s-6,Y-6],[-s,Y-5],[0,Y-16],[s,Y-5],[s+6,Y-6],[s+1,Y-2],[-s-1,Y-2]],ink,1,'#3b3830');
 }
 path([[0,-45],[0,-59],[11,-56],[0,-53]],'#922118',1,'#922118');g.restore()
 }
 });
 const label=(str,x,y,rot,size)=>{
 g.save();g.translate(x,y);g.rotate(rot);g.font='bold '+size+'px Georgia';g.textAlign='center';g.fillStyle='#37200f9e';g.strokeStyle='#e8d3a552';g.lineWidth=3;
 g.strokeText(str,0,0);g.fillText(str,0,0);g.restore()
 };
 label(places[i][0].split('').join(' '),575,123,.19,16);
 label(places[i][1].split('').join(' '),370,566,-.17,14);
 label(tr('I N K    S E A','М О Р Е    Т У Ш И'),785,595,-.29,14);
 g.save();g.translate(89,134);g.rotate(-.067);g.strokeStyle='#4d301d';g.lineWidth=1.3;g.fillStyle='#efdbafbd';g.fillRect(-22,-30,44,85);g.strokeRect(-22,-30,44,85);g.strokeRect(-19,-27,38,79);
 Array.from(places[i][2]).forEach((a,j)=>label(a,0,4+j*32,0,26));g.fillStyle='#8b2415d9';g.fillRect(-10,59,20,20);g.fillStyle='#f1cf97';g.font='14px serif';g.fillText('印',-7,74);g.restore();
 // Store a compact picking mask for terrain interactions, never sample the main canvas.
 const mask=new Uint8Array(W*H);
 for(let a=0;a<mask.length;a++){
 const k=floor(floor(a/W)*scale)*w+floor(a%W*scale);
 mask[a]=surf[k]<=0?0:alt[k]>.49?2:1;
 }
 surface[i]=mask;
 // Feather the edges into the continuous fog layer.
 g.globalCompositeOperation='destination-in';
 for(const [x,y,n] of [[W,0,39/W],[0,H,36/H]]){
 const fade=g.createLinearGradient(0,0,x,y);
 fade.addColorStop(0,'transparent');fade.addColorStop(n,'black');
 fade.addColorStop(1-n,'black');fade.addColorStop(1,'transparent');
 g.fillStyle=fade;g.fillRect(0,0,W,H)
 }
 tiles[i]=t;return t
}
let index=0,selected=0,zoom=1,base=1,x0=500,y0=350,width,height,dpr;
let camera=null,trip=null,px=.48,py=.44,dirty=true;
let beaten=new Set(),branch=[0,0,0,0,0];
const scrollBox=$('scroll'),panel=$('panel'),pins=[],spot=$('spots');
const world=(i,n)=>[points[i][n][0]+i*W,points[i][n][1]];
const face=(i,n)=>'<div class="portrait" role="img" aria-label="'+data[i].people[n][0]+'" style="background-image:var(--cast'+i+');background-position:'+(n%2?100:0)+'% '+(n>1?100:0)+'%"></div>';
data.forEach((_,i)=>host.style.setProperty('--cast'+i,'url("'+cast(i)+'")'));
let timer;
function note(s,ms=2800){clearTimeout(timer);$('status').textContent=s;if(ms)timer=setTimeout(()=>$('status').textContent='',ms)}
function resize(){
 if(!active)return;
 width=view.clientWidth;height=view.clientHeight;dpr=min(2,window.devicePixelRatio||1);
 screen.width=width*dpr;screen.height=height*dpr;
 base=min(width/930,height/628);
 if(width<540)base=width/945;
 if(zoom<.69&&!trip&&!camera){zoom=max(zoom,farZoom());limit()}
 dirty=true;
}
function center(i){camera=null;x0=i*W+500;y0=350;zoom=1;dirty=true}
function updateTabs(){
 [...$('tabs').children].forEach((b,i)=>{
 b.classList.toggle('active',index===i);
 b.disabled=!chapterOpen(journey,i);
 b.innerHTML='<b>'+(b.disabled?'◇':beaten.has(i*4+3)?'✓':chapters[i])+'</b>'+data[i].title;
 if(i===index){const nav=$('tabs');if(b.offsetLeft<nav.scrollLeft||b.offsetLeft+b.offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=b.offsetLeft-10}
 })
}
function pick(i,n,recenter=false){
 if(trip)return;
 $('activate').disabled=!chapterOpen(journey,i);
 $('activate').textContent='✦ '+landNames[i];
 if(i!==index){$('hint').textContent='';messageEnd=0}
 note('');
 index=i;selected=n;if(recenter)fly(i*W+500,350,1);
 const e=data[i],p=e.people[n],won=beaten.has(i*4+n);
 updateTabs();
 pins.forEach((b,k)=>{
 const part=floor(k/4),j=k%4,done=beaten.has(k),active=part===i&&j===n;
 b.className='marker'+(j===3?' boss':'')+(done?' done':'')+(active?' selected':'')+(!done&&part===i&&(j===0||j===3&&branch[i]||j===1&&!branch[i]&&beaten.has(i*4)||j===2&&!branch[i]&&beaten.has(i*4))?' next':'');
 b.classList.toggle('locked',!unlocked(journey,k));
 b.classList.toggle('current',j===3&&chapterOpen(journey,part)&&!done);
 b.querySelector('i').textContent=done?'✓':j===3?'城':j===0?'◆':j===1?'社':'◇';
 b.setAttribute('aria-pressed',active);
 });

 const id=i*4+n, ready=unlocked(journey,id), boss=n===3, mission=encounter(id,branch[i],settings().difficulty);
 const reason=!chapterOpen(journey,i)?tr('Defeat the previous boss','Победи предыдущего босса'):
   !beaten.has(i*4)?tr('Win at the outpost','Победи на заставе'):tr('Win on either road','Пройди одну из двух дорог');
 const status=won?tr('Victory','Победа'):[tr('Outpost','Застава'),tr('High road','Верхняя дорога'),tr('Low road','Нижняя дорога'),tr('Boss','Босс')][n];
 const help=branch[i]?tr('Ally','Союзник')+' · '+e.people[branch[i]][0]:'';
 panel.innerHTML=`
 <div class="line eyebrow"><span>${chapters[i]} · ${status}</span><span>${['01','02 A','02 B','03'][n]}</span></div>
 ${face(i,n)}<div class="name"><h2>${p[0]}</h2><h3>${p[1]}</h3></div>
 <p class="bio">${p[2]}</p>
 <div class="move">${boss?`<b>${e.power}</b> · ${e.rule}<blockquote>${e.quote}</blockquote>${help}<br><button class="link" id="counter">${tr('How to win','Как победить?')}</button>`:p[3]}
 ${n===1||n===2?'<br><b>'+(help||tr('Your first choice becomes your ally','Первый побеждённый на развилке станет союзником'))+'</b>':''}</div>
 <div class="base"><small>${difficulties[mission.difficulty]} · ${mission.vpToWin} ${tr('pts','очк.')} · ${generals[settings().general]} · ${settings().untimed?'∞':mission.turnTimerSec+' + 4 '+tr('s','с')}</small>
 <button class="action" id="win" ${ready?'':'disabled'}>${!ready?reason:won?tr('Fight again','Повторить бой'):boss?tr('Challenge boss','Вызвать босса'):tr('Start battle','Начать бой')} →</button></div>`;
 panel.scrollTop=0;
 $('win').onclick=()=>{
   if(trip || !unlocked(journey,id))return;
   journey.cursor=id;save();suspend();fight(id)
 };
 if($('counter'))$('counter').onclick=()=>{openBook(i);$('book').querySelector('article:last-of-type').scrollIntoView({block:'center'})};
 $('trail').textContent=beaten.has(19)?tr('Epilogue','Финал'):tr('Next battle','К цели');
 dirty=true
}
function transition(i){
 if(i>=4 || trip || !beaten.has(i*4+3))return;
 pick(i,3);
 make(i+1);camera=null;
 trip={from:i,start:performance.now(),t:0,x:x0,y:y0,z:zoom};
 note(data[i].people[3][0]+tr(' · Victory → ',' · Победа  →  ')+data[i+1].people[3][0],0);
 $('trail').textContent=tr('Skip transition','Завершить переход');
 $('activate').disabled=true;$('win').disabled=true;spot.style.visibility='hidden';$('hint').textContent='';
}
function finish(){
 if(!trip)return;

 const i=trip.from+1;trip=null;spot.style.visibility='';center(i);pick(i,0);
 delete journey.arrival;save();note(tr('Province unlocked','Открыта провинция')+' · '+data[i].title);
 chapterIntro(i)
}
function switchMap(i){
 if(trip || !chapterOpen(journey,i))return;
 pick(i,nextEncounter(journey,i)%4,true);note('')
}
$('trail').onclick=()=>{
 if(trip)return finish();
 if(beaten.has(19))return epilogue();
 const i=min(4,journey.wins.filter(n=>n%4===3).length);
 switchMap(i);
 if(!branch[i]&&beaten.has(i*4))note(tr('Choose one of the two roads','Выбери одну из двух дорог'))
};
$('leave').onclick=()=>{suspend();leave()};
$('options').onclick=()=>{if(!trip)options(()=>pick(index,selected))};
for(let i=0;i<5;i++){
 let b=document.createElement('button');b.onclick=()=>switchMap(i);$('tabs').append(b);
 for(let n=0;n<4;n++){
 let el=document.createElement('button');
 el.innerHTML='<span>'+names[i][n]+'</span><i></i>';
 el.ariaLabel=names[i][n]+' · '+data[i].people[n][0];el.title=data[i].people[n][0]+' · '+data[i].people[n][1];
 el.onclick=()=>{
 const [x,y]=world(i,n);const far=isFar();pick(i,n);
 burst(x,y,'seal');
 if(far)fly(i*W+500,350,1);
 else fly(lerp(i*W+500,x,.65),lerp(350,y,.65),clamp(zoom,1.2,2.4));
 };
 el.onpointerenter=()=>{hover=i*4+n;dirty=true};
 el.onpointerleave=()=>{hover=-1;dirty=true};
 spot.append(el);pins.push(el)
 }}
const found=new Set(),memos=[];
const fragments=ru?[
 ['На обороте счётной книги','В списке сорок зачёркнутых строк. Если поднести бумагу к свету, между ними проявляется мука. «Мельница работает. Пошлите за нами лодку».'],
 ['Внутри колокола','Имена мастеров высечены изнутри, чтобы их не стёр снег. Ты узнаёшь имя брата Дайго. Под ним кто-то недавно выцарапал новое слово. «Здесь».'],
 ['В промокшем конверте','«У берега пусто, но каждую ночь в воде отражается свет в сорока домах. Мы кричим, а лодки проходят над нами». Подпись размыта.'],
 ['На полях учебника','Твоя детская рука нарисовала кривой мостик. Красная тушь исправила изгиб. Рядом замечание Аи. «У прямой дороги нет памяти».'],
 ['Под корой старой сосны','Две отметки роста на одной высоте. Под каждой по имени. Ножом выведено третье, чуть выше. Ая каждый год приходила отмечать здесь свой рост за всех троих.']
]:[
 ['On the ledger','Forty crossed-out names. Flour shows between the lines. “The mill is running. Send us a boat.”'],
 ['Inside the bell','Daigo’s brother carved his name into the bronze. Beneath it a new word reads “Here.”'],
 ['A soaked envelope','“Every night the water holds the light of forty houses. Boats sail over our voices.”'],
 ['On a school page','Your crooked bridge was corrected in red ink. Aya wrote “A straight road has no memory.”'],
 ['Under the pine bark','Two marks at the same height, then a third above. Aya came here every year to measure the three of them.']
];
const memoryXY=[[498,353],[314,319],[514,168],[625,328],[469,427]];
fragments.forEach(([title,text],i)=>{
 const m=document.createElement('button');m.className='memo';m.textContent='印';m.title=tr('Golden seal · ','Золотая печать · ')+title;m.ariaLabel=m.title;
 m.onclick=()=>{if(!chapterOpen(journey,i))return;found.add(i);journey.seals=[...found];save();fx("stamp");m.classList.add('found');$('count').textContent=tr('Seals ','Печати ')+found.size+'/5';
 $('book').innerHTML='<div class="eyebrow">'+data[i].title+tr(' · Seal ',' · Печать ')+found.size+tr(' of 5</div><h2>',' из 5</div><h2>')+title+'</h2><p>'+text+'</p>'+(found.size===5?(!ru?'<blockquote>All five seals bear the watermark of a mill wheel.</blockquote>':'<blockquote>Собраны все пять печатей. Теперь на каждом листе виден один и тот же водяной знак — мельничное колесо.</blockquote>'):'')+'<button class="action" id="back">'+tr("Back to map","К карте")+'</button>';
 $('back').onclick=()=>scrollBox.close();scrollBox.showModal();scrollBox.scrollTop=0};
 spot.append(m);memos.push(m)
});
const ease=u=>u*u*(3-2*u);
const farZoom=()=>min(.5,width/(base*5200));
const isFar=()=>zoom<.69;
// Spread the sheets into an archipelago at atlas scale. Use one transform
// for drawing, labels, hit testing, and the ends of each boss segment.
function island(i){
 const a=ease(clamp((.69-zoom)/(.69-farZoom())));
 const k=base*zoom;
 const gap=min(height*.31, width*.26);
 const s=1+a*min(.46,max(0,(gap/(W*k)-.45)*.6));
 const x=i*W+500+a*(2-i)*52;
 const y=350+gap*[.83,-.16,.55,-.76,.03][i]*a/k;
 return {x,y,s,left:x-500*s,top:y-350*s}
}
function projected(i,n){
 const {s,left,top}=island(i);
 return [left+points[i][n][0]*s,top+points[i][n][1]*s]
}
function islandAt(x,y){
 let best=-1,distance=Infinity;
 for(let i=0;i<5;i++){
 const m=island(i),u=(x-m.left)/m.s,v=(y-m.top)/m.s;
 const d=Math.hypot(u-500,(v-350)*1.45);
 if(d<distance&&d<510){best=i;distance=d}
 }
 return best
}
function fly(x,y,z,duration=560){
 if(trip)return;
 camera={x:x0,y:y0,z:zoom,tx:x,ty:y,tz:z,time:performance.now(),duration};
 dirty=true;
}
function limit(){
 const gap=width/(2*base*zoom),edge=min(gap*.65,500),blend=clamp((.5-zoom)/(.5-farZoom()||1));
 x0=lerp(clamp(x0,edge,W*5-edge),2500,blend**4);
 y0=lerp(clamp(y0,70,630),350,clamp((.9-zoom)*1.6));dirty=true
}
function zoomBy(f,ax=width/2,ay=height/2){
 if(trip)return;
 camera=null;
 const old=zoom;zoom=clamp(zoom*f,farZoom(),3.2);
 x0+=(ax-width/2)/base*(1/old-1/zoom);
 y0+=(ay-height/2)/base*(1/old-1/zoom);limit()
}
$('minus').onclick=()=>zoomBy(.78);$('plus').onclick=()=>zoomBy(1/.78);
$('home').onclick=()=>trip?finish():fly(index*W+500,350,1);
$('atlas').onclick=()=>{
 if(trip)return finish();
 if(zoom<=farZoom()+.01)fly(index*W+500,350,1,780);
 else fly(2500,350,farZoom(),860);
};
view.onwheel=e=>{
 e.preventDefault();const r=view.getBoundingClientRect();
 zoomBy(Math.exp(-clamp(e.deltaY,-120,120)*.0026),e.clientX-r.left,e.clientY-r.top)
};
const dragging=new Map(),distance=()=>{let [a,b]=dragging.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};
let tap=null,pointer=false,hover=-1;
function toWorld(x,y){return [x0+(x-width/2)/(base*zoom),y0+(y-height/2)/(base*zoom)]}
function locate(e){
 const r=view.getBoundingClientRect();px=(e.clientX-r.left)/width;py=(e.clientY-r.top)/height;
 pointer=true;
}
view.onpointerdown=e=>{
 if(trip||e.target.closest('button')||e.button!==0)return;
 camera=null;locate(e);dragging.set(e.pointerId,[e.clientX,e.clientY]);
 tap=dragging.size===1?[e.clientX,e.clientY]:null;
 view.setPointerCapture(e.pointerId)
};
view.onpointermove=e=>{
 locate(e);
 if(!dragging.has(e.pointerId)||trip)return;
 const old=dragging.get(e.pointerId),prev=dragging.size===2?distance():0;
 if(tap&&Math.hypot(tap[0]-e.clientX,tap[1]-e.clientY)>5)tap=null;
 dragging.set(e.pointerId,[e.clientX,e.clientY]);
 if(prev>0){
 const [a,b]=dragging.values(),r=view.getBoundingClientRect();
 zoomBy(distance()/prev,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top)
 }else if(!tap){x0-=(e.clientX-old[0])/(base*zoom);y0-=(e.clientY-old[1])/(base*zoom);limit()}
};
view.onpointerup=e=>{
 if(!dragging.delete(e.pointerId))return;
 if(tap&&!trip){locate(e);explore(...toWorld(px*width,py*height))}
 tap=null;if(e.pointerType==='touch')pointer=false
};
view.onpointercancel=e=>{dragging.delete(e.pointerId);tap=null;pointer=false};
view.onpointerleave=()=>pointer=false;
view.onkeydown=e=>{
 if(trip)return;
 if(e.key==='+'||e.key==='=')zoomBy(1.22);
 if(e.key==='-')zoomBy(.82);
 if(e.key.startsWith('Arrow')){camera=null;e.preventDefault();const d=55/(base*zoom);x0+=d*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));y0+=d*((e.key==='ArrowDown')-(e.key==='ArrowUp'));limit()}
};
// All moving objects are positioned in map coordinates. Hit tests use the same coordinates.
let pulses=[],prints=[],messageEnd=0;
const winds=[0,0,0,0,0];
const touches=!ru?['Sluice opened','An echo fills the pass','The ferry picks up speed','Snow sweeps across the ridge','Palace lanterns lit']:['Затвор мельницы открыт','Эхо разносится по ущелью','Паром набирает ход','Снег срывается с перевала','Зажглись дворцовые фонари'];
const landmarks=[[256,river(256,0)],[511,334],[465,306],[365,316],[552,324]];
const landNames=!ru?['Open sluice','Strike gong','Speed up ferry','Call a blizzard','Light lanterns']:['Открыть затвор мельницы','Ударить в гонг','Ускорить паром','Позвать метель','Зажечь фонари'];
const ferryAngle=t=>t/7800+windPhase[2]*.19;
const boatX=t=>490+220*sin(ferryAngle(t));
function landmark(i,t){
 if(i!==2)return landmarks[i];
 const x=boatX(t);
 return [x,river(x,i)]
}
function terrain(x,y){
 const i=floor(x/W);
 return y>=0&&y<H?surface[i]?.[floor(y)*W+floor(x-i*W)]||0:0
}
function burst(x,y,type){
 pulses.push({x,y,type,start:performance.now()});if(pulses.length>28)pulses.shift()
}
function clearLife(){prints=[];pulses=[];windPhase.fill(0);winds.fill(0);messageEnd=0}
function hint(s,d=2200){$('hint').textContent=s;messageEnd=performance.now()+d}
function nearThing(i,x,y,t){
 const [u,v]=landmark(i,t);
 return Math.hypot(x-i*W-u,y-v)<max(33,20/(base*zoom))
}
function awaken(i,t){
 const [x,y]=landmark(i,t);
 winds[i]=t+6500;
 burst(i*W+x,y,i===2?'water':'seal');hint(touches[i]);
}
$('activate').onclick=()=>{
 if(trip||!chapterOpen(journey,index))return;
 const t=performance.now(),[x,y]=landmark(index,t);
 fly(index*W+x,y,1.48,740);awaken(index,t)
};
function explore(x,y){
 const i=floor(x/W),t=performance.now();
 if(isFar()){
 const target=islandAt(x,y);
 if(target>=0){pick(target,chapterOpen(journey,target)?nextEncounter(journey,target)%4:3,true);return}
 burst(x,y,'water');return
 }
 if(i<0||i>4||y<0||y>=H){burst(x,y,'water');return}
 if(!chapterOpen(journey,i)){pick(i,3);note(tr('Defeat the previous boss','Победи предыдущего босса'));return}
 if(nearThing(i,x,y,t)){
 awaken(i,t);
 return
 }
 const province=terrain(x,y);
 if(!province){burst(x,y,'water');return}
 if(i!==index)pick(i,0);
 const [mx,my]=memoryXY[i];
 const angle=Math.atan2(my-y,i*W+mx-x);
 prints.push({x,y,angle,i,high:province===2,t});
 if(prints.length>5)prints.shift();
 if(!found.has(i))hint(tr('Ink points toward the hidden seal','Тушь указывает на тайную печать'),1700);
 else hint(province===2?tr('Mountain ridge','Горный хребет'):tr('Valley','Долина'),1050)
}
function ellipse(x,y,r,h,color,fill=false,line=1){
 c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);
 if(fill){c.fillStyle=color;c.fill()}else{c.lineWidth=line;c.strokeStyle=color;c.stroke()}
}
function stroke(points,color,line=1,fill){
 c.beginPath();for(const p of points)c.lineTo(...p);
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 c.strokeStyle=color;c.lineWidth=line;c.stroke()
}
function halo(x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,'#ffe39a00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
const brown='#392515',cream='#ffe6aa',red='#992613';
function flag(x,y,t,color,size=1){
 c.save();c.translate(x,y);c.scale(size,size);
 stroke([[0,0],[0,-32]],brown,2.4);
 ellipse(0,-33,2,2,cream,true);
 const wave=(n)=>sin(t*.006-n*.4)*1.7;
 const edge=Array.from({length:20},(_,j)=>[j,-31+wave(j)]);
 stroke([...edge,...edge.reverse().map(([u,v])=>[u,v+12])],brown,.85,color);
 ellipse(9,-25+wave(9),2.8,3,cream,true);c.restore()
}
function lantern(x,y,t,on){
 c.save();c.translate(x,y);c.rotate(sin(t/470+x)*.09);
 if(on)halo(0,0,33,'#ffd44d');
 ellipse(0,0,6.7,9.8,brown,true);ellipse(0,0,5.5,8.8,on?'#ff9327':'#a5391e',true);
 for(let k=-6;k<=6;k+=3)stroke([[-5,k],[5,k]],'#63291290');
 if(on)halo(0,0,7,'#fff6b9');
 stroke([[0,9],[0,16]],red,2);c.restore()
}
function drawThing(i,t,hot){
 const [x,y]=landmark(i,t),active=winds[i]>t;
 c.save();c.translate(x,y);
 if(i!==2)ellipse(2,16,25,5,'#3b1e1259',true);
 halo(0,1,hot?65:42,'#ffe09be8');
 if(!active){
 const q=.5+.5*sin(t/430+i);
 c.save();c.translate(23,-25+q*4);halo(0,0,17,'#fff1a1');
 const h=6+q*4;stroke([[0,-h],[2,-2],[h,0],[2,2],[0,h],[-2,2],[-h,0],[-2,-2]],'#7c4621',1,'#fffad4');c.restore()
 }
 if(active&&i===0)for(let q=0;q<18;q++){
 const u=(t/700+q/18)%1;
 ellipse(5+u*42,16-u*(1-u)*(55+q%5*6)+q%6,2,1.6,'#fff9d9',true)
 }
 if(hot)c.scale(1.18,1.18);
 if(i===0){
 stroke([[-22,13],[-14,-10],[-5,-10],[1,14]],brown,2,'#b37f41');
 stroke([[-31,-7],[-21,-22],[-3,-22],[6,-7]],brown,2,'#4e3622');
 c.translate(6,1);c.rotate(t*.00053+windPhase[0]);
 ellipse(0,0,18,18,brown,true);ellipse(0,0,15.4,15.4,'#d39a51',true);
 for(let j=0;j<10;j++){c.rotate(TAU/10);stroke([[0,0],[0,18]],brown,2);stroke([[-4,19],[4,19]],brown,3)}
 ellipse(0,0,4,4,cream,true);
 }else if(i===1){
 stroke([[-20,17],[-20,-23],[20,-23],[20,17]],brown,4);
 stroke([[-28,-23],[28,-23]],red,5);
 c.rotate(active?.22*sin(t*.017):.032*sin(t*.002));
 stroke([[-8,-21],[-4,-13],[4,-13],[8,-21]],brown,1.5);
 ellipse(0,0,15,15,brown,true);ellipse(0,0,13,13,'#c4933f',true);ellipse(0,0,9,9,brown);ellipse(0,0,5,5,'#ffe880',true);
 if(active)for(let q=0;q<3;q++)ellipse(0,0,17+(t/25+q*11)%33,17+(t/25+q*11)%33,'#fff0c391',false,1.5)
 }else if(i===2){
 c.rotate(.06*sin(t/540));if(cos(ferryAngle(t))<0)c.scale(-1,1);
 stroke([[-24,0],[-15,8],[13,8],[26,-2]],brown,2,'#6c3016');
 stroke([[-1,0],[-1,-35]],brown,2);
 stroke([[1,-33],[18,-6],[1,-5]],brown,1,cream);
 stroke([[-3,-30],[-4,-6],[-17,-7]],brown,1,red);
 for(let q=1;q<4;q++)stroke([[-19,6+q],[-27-q*6+sin(t/190)*3,6+q*2]],'#fff3d1c5',1.5)
 }else if(i===3){
 for(const dx of [-13,13])stroke([[dx,17],[dx*.9,-20]],red,5);
 stroke([[-22,-10],[22,-10]],red,4);
 stroke([[-26,-24],[-20,-21],[20,-21],[26,-24]],brown,5);
 stroke([[-22,-19],[22,-19]],red,4);
 stroke([[-26,-27],[-20,-24],[20,-24],[26,-27]],'#fff7ea',2);
 }else{
 stroke([[-26,17],[-25,-26],[25,-26],[26,17]],brown,2);
 for(let q=-1;q<=1;q++){stroke([[q*16,-26],[q*16,-5]],brown);lantern(q*16,q===0?3:-4,t,active||q===0)}
 }
 c.restore()
}
// A drop of ink traces elevation contours and points to the lost seal.
function drawPrints(t,k){
 prints=prints.filter(p=>t-p.t<3200);
 for(const p of prints){
 const u=clamp((t-p.t)/3200), spread=1-(1-clamp(u*2.8))**3;
 const size=clamp(1/k,.7,1.8),radius=spread*92*size;
 c.save();c.translate(p.x,p.y);
 c.globalAlpha=(1-ease(clamp((u-.56)/.44)))*clamp(u*22);
 if(radius<1){c.restore();continue}
 const wash=c.createRadialGradient(0,0,0,0,0,radius);
 wash.addColorStop(0,'#ffe8a8da');wash.addColorStop(.66,'#d6a05736');wash.addColorStop(1,'#70361300');
 ellipse(0,0,radius,radius,wash,true);
 for(let n=0;n<5;n++){
 c.beginPath();
 for(let q=0;q<=96;q++){
 const a=TAU*q/96;
 const r=radius*(.33+n*.15+.12*noise(p.x*.08+cos(a)*2,p.y*.08+sin(a)*2)+.035*sin(a*7+n*.45));
 const x=r*cos(a),y=r*sin(a)*.81;
 if(!terrain(p.x+x,p.y+y))c.moveTo(x,y);else c.lineTo(x,y)
 }
 c.strokeStyle=n===4?'#8e2718b9':'#452d1c73';c.lineWidth=(n===4?2.3:1)*size;c.stroke()
 }
 c.scale(size*spread,size*spread);
 if(!found.has(p.i)){
 c.save();c.rotate(p.angle);
 const d=52+5*sin(t*.007);
 stroke([[d+16,0],[d-5,-8],[d,0],[d-5,8]],cream,1.8,red);
 c.restore();
 }
 ellipse(0,0,18,18,'#381c11c9',true);
 ellipse(0,0,16,16,cream,false,1.1);
 c.fillStyle=cream;c.font='21px serif';c.textAlign='center';c.fillText(p.high?'山':'里',0,7);
 c.restore()
 }}
let windPhase=[0,0,0,0,0],clockLast=0;
function weather(i,t,k,dt){
 const live=winds[i]>t;
 c.save();c.translate(i*W,0);
 const [mx,my]=toWorld(px*width,py*height),dx=mx-i*W;
 const hot=pointer&&!trip&&chapterOpen(journey,i)&&nearThing(i,mx,my,t);
 if(!trip&&floor(mx/W)===i&&pointer&&t>messageEnd&&!dragging.size){
 view.classList.toggle('inspect',hot);
 if(hot)hint(landNames[i],120)
 }
 windPhase[i]+=dt*(live?.003:hot?.0014:0);
 drawThing(i,t,hot);
 for(let j=0;j<4;j++){
 const [x,y]=points[i][j];
 const victory=beaten.has(i*4+j);
 const near=hover===i*4+j;
 if(near)halo(x,y,85,'#ffe496c0');
 flag(x+(j===3?52:-36),y+11,t+j*150,victory?'#305743':j===3?red:'#284356',j===3?1.32:1);
 if(i===4)for(let l=0;l<5;l++)lantern(x-55+l*29,y+41+sin(l*5)*6,t,live||near||victory);
 for(let q=0;q<5;q++){
 const progress=(t/3400+q/5+j*.32)%1;
 c.globalAlpha=.42*(1-progress);
 ellipse(x+34+progress*32,y-7-progress*55+sin(t*.002+q)*3,3+progress*13,4+progress*10,'#fff3cf',true)
 }
 c.globalAlpha=1
 }
 if(i===0||i===2){
 for(let j=0;j<6;j++){
 const x=(t/29+175+i*175)%1240-110-abs(j-3)*21,y=194+i*102+sin(t*.00057)*78+j*18;
 const flee=pointer?clamp(1-Math.hypot(x-dx,y-my)/155):0;
 const wing=sin(t*.005+j*2)*9;
 c.save();c.translate(x,y-42*flee);c.rotate(.04+.24*sin(t/1090+j*.1));
 c.globalAlpha=clamp(min(x,1000-x)/60);
 ellipse(5,16,10,3,'#2a170e44',true);
 for(const d of [-1,1]){
 stroke([[-4,0],[-7,d*8],[-10,d*(16+wing*.6)],[0,d*10],[4,0]],brown,1,'#fff9e4');
 stroke([[-6,d*9],[-11,d*(16+wing*.6)],[-2,d*11]],brown,1,brown)
 }
 stroke([[-11,1],[10,0]],brown,3);stroke([[-7,1],[9,0]],'#fffbea',1.8);stroke([[8,0],[14,-1]],red,1.6);
 c.restore()
 }}
 if(i===1||i===3||i===4){
 const snow=i===3, count=snow?(live?380:165):48;
 const drift=snow?windPhase[3]:0;
 for(let j=0;j<count;j++){
 const x=(j*517+drift*(35+j%5*3)+t*(.017+.004*(j%5)))%W,y=(31*j+drift*11+t*(.022+(j%7)*.003))%H;
 const force=pointer?clamp(1-Math.hypot(dx-x,y-my)/95):0;
 c.save();c.translate(x+(x-dx)*force+sin(t/720+j)*9,y+(y-my)*force);
 c.globalAlpha=clamp(min(x,W-x,y,H-y)/56)*(.58+.21*sin(j+t/700));
 if(snow&&live)stroke([[-9-j%6,-4],[4,2]],'#fffdf1',1.2+j%3);
 else if(snow)ellipse(0,0,1+j%3,1+j%3,'#fffdf1',true);
 else{c.rotate(j+t*.002);ellipse(0,0,5,2.2,i===4?'#ffd99e':j%2?'#992e12':'#e1751a',true)}
 c.restore()
 }}
 c.restore();

}
const fog=document.createElement('canvas'),fg=fog.getContext('2d');
let haze,lastFog=-1000,lastFrame=0;
function atmosphere(t,L,T,k,moving){
 const w=clamp(Math.round(width/4.5),96,360),h=clamp(Math.round(height/4.5),84,240);
 if(!haze||w!==fog.width||h!==fog.height){
 fog.width=w;fog.height=h;haze=fg.createImageData(w,h);lastFog=-1000;
 }
 if(moving||dirty||t-lastFog>70){
 const mist=clamp((1.08-zoom)/.66),a=haze.data;
 const z=t*.000082;
 const atlas=isFar(),sheets=atlas?[0,1,2,3,4].map(island):null;
 const columns=atlas?Array.from({length:w},(_,i)=>{
 const x=L+(i+.5)/w*width/k;
 return sheets.map(m=>[500-abs(x-m.x)/m.s,m]).filter(([edge])=>edge>0)
 }):null;
 for(let j=0,q=0;j<h;j++){
 const v=(j+.5)/h,y=T+v*height/k;
 for(let i=0;i<w;i++,q+=4){
 const u=(i+.5)/w,x=L+u*width/k;
 // Move two independent banks of mist across the parchment. Fully obscure the
 // outer edge of the world. No copying or repeating strips of map textures.
 const n=fb(7*u+z+x*.00047,8*v+.43*z+y*.0005);
 const wisps=noise(12*u-z,19*v+2*z+n*2)*.22;
 let dist=min(y,H-y,x,W*5-x);
 if(atlas){
 dist=0;
 for(const [edge,m] of columns[i]){
 const dy=abs(y-m.y)/m.s;
 const round=320-Math.sqrt(((500-edge)*.58)**2+(dy*.84)**2);
 dist=max(dist,min(edge,350-dy,round+18*n))
 }
 }
 const borders=1-ease(clamp((dist-3)/(88+mist*56)));
 const edge=clamp((.27-min(u,v,1-u,1-v))/.3);
 const pointerClear=pointer?clamp(1-((u-px)**2+(v-py)**2)*39):0;
 const bank=clamp(.14+mist*.28+n*.56+wisps+edge*.27);
 const veil=bank*(.09+mist*.55)*(1-.8*pointerClear);
 const coverage=lerp(veil,1,borders);
 const value=184+44*n+21*wisps+mist*14-21*edge;
 a[q]=value+13;a[q+1]=value+8;a[q+2]=value-9;a[q+3]=coverage*255
 }}
 fg.putImageData(haze,0,0);lastFog=t
 }
 c.drawImage(fog,0,0,width,height)
}
function moveCamera(t){
 if(trip){
 // Settle on the defeated boss, follow ONE stroke, then frame the next province.
 const {from,start}=trip,a=world(from,3),b=world(from+1,3),u=clamp((t-start)/4800);
 const enter=ease(clamp(u/.17)),exit=ease(clamp((u-.82)/.18));
 const s=trip.t=ease(clamp((u-.17)/.65));
 const x=lerp(a[0],b[0],s),y=lerp(a[1],b[1],s);
 x0=lerp(lerp(trip.x,x,enter),W*(from+1.5),exit);
 y0=lerp(lerp(trip.y,y,enter),350,exit);
 zoom=lerp(lerp(trip.z,1.10-.35*sin(s*Math.PI),enter),1,exit);
 dirty=true;if(u===1)finish()
 }else if(camera){
 const p=camera,u=clamp((t-p.time)/p.duration),s=ease(u);
 x0=lerp(p.x,p.tx,s);y0=lerp(p.y,p.ty,s);
 zoom=lerp(p.z,p.tz,s)-sin(Math.PI*s)*min(.36,abs(p.x-p.tx)/7200,p.tz*.36,p.z*.36);
 dirty=true;if(u===1)camera=null
 }
}
function bossRoute(t,k,L,T){
 const place=(i)=>{const [x,y]=projected(i,3);return [(x-L)*k,(y-T)*k]};
 const thick=clamp(k*5,2.8,6);
 c.lineCap='round';c.lineJoin='round';
 // One monotone, open polyline. The alternate village encounters are not roads.
 if(isFar()){
 c.beginPath();for(let i=0;i<5;i++)c.lineTo(...place(i));
 c.strokeStyle='#63432c80';c.lineWidth=1.5;c.stroke()
 }
 c.beginPath();c.moveTo(...place(0));
 let head=null;
 for(let i=0;i<4;i++){
 if(!beaten.has(i*4+3))break;
 const a=place(i),b=place(i+1),f=trip&&trip.from===i?trip.t:1;
 head=[lerp(a[0],b[0],f),lerp(a[1],b[1],f)];
 c.lineTo(...head);if(f<1)break
 }
 if(!head)return;
 c.setLineDash([thick*1.72,thick*2.6]);
 c.strokeStyle='#fff2bb';c.lineWidth=thick+3;c.stroke();
 c.strokeStyle='#a22813';c.lineWidth=thick;c.stroke();c.setLineDash([]);
 if(!trip)return;
 for(let j=0;j<2;j++){
 const i=trip.from+j,[x,y]=place(i);
 ellipse(x,y,20,20,j?'#33241e':'#922a13',true);
 ellipse(x,y,20,20,'#ffe3a2',false,2);
 c.fillStyle='#fff4d5';c.font='bold 21px Georgia';c.textAlign='center';c.fillText(j?'城':'勝',x,y+7);
 const title=data[i].people[3][0];c.font='bold 19px Georgia';c.lineWidth=5;c.strokeStyle='#2b1912';c.strokeText(title,x,y-31);c.fillText(title,x,y-31)
 }
 if(trip.t>0&&trip.t<1){
 halo(...head,32,'#ffe18a');ellipse(...head,8,8,red,true);ellipse(...head,8,8,cream,false,2);
 for(let i=0;i<14;i++){const p=(t*.002+i/14)%1;ellipse(head[0]-p*33,head[1]+p*sin(i*28)*14,2-p,2-p,cream,true)}
 }
}
function drawPins(L,T,k){
 const far=isFar();
 const overview=zoom<=farZoom()+.01;
 if($('atlas').getAttribute('aria-pressed')!==String(overview)){
 $('atlas').setAttribute('aria-pressed',overview);
 $('atlas').textContent=overview?tr('Back','Назад'):tr('Full route','Весь путь')
 }
 pins.forEach((el,id)=>{
 const i=floor(id/4),j=id%4,[x,y]=projected(i,j),X=(x-L)*k,Y=(y-T)*k;
 const visible=(!far||j===3)&&X>9&&X<width-9&&Y>31&&Y<height-40;
 el.style.display=visible?'flex':'none';if(!visible)return;
 el.classList.toggle('overview',far);
 const title=far?data[i].people[3][0]:names[i][j];
 const icon=beaten.has(id)?'✓':far?chapters[i]:['◆','社','◇','城'][j];
 if(el.firstChild.textContent!==title)el.firstChild.textContent=title;
 if(el.lastChild.textContent!==icon)el.lastChild.textContent=icon;
 el.style.left=X+'px';el.style.top=Y+'px';
 const half=el.offsetWidth/2+2;
 el.firstChild.style.transform='translateX('+(clamp(X,half,width-half)-X)+'px)'
 });
 memos.forEach((m,i)=>{
 const [x,y]=memoryXY[i],X=(x+W*i-L)*k,Y=(y-T)*k;
 m.style.display=!chapterOpen(journey,i)||X<18||X>width-18||Y<38||Y>height-63||zoom<.76?'none':'block';
 m.style.left=X+'px';m.style.top=Y+'px'
 });
 dirty=false
}
function draw(t){
 if(!active)return;
 animation=requestAnimationFrame(draw);
 if(document.hidden || (!dirty && (scrollBox.open || !trip&&!camera&&t-lastFrame<30)))return;
 const dt=min(65,t-lastFrame);lastFrame=t;moveCamera(t);
 if(t>messageEnd){if($('hint').textContent)$('hint').textContent='';view.classList.remove('inspect')}
 const k=base*zoom,L=x0-width/(2*k),T=y0-height/(2*k),R=L+width/k;
 const start=max(0,floor(L/W)),stop=min(4,floor(R/W));
 c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#918e7a';c.fillRect(0,0,width,height);
 c.save();c.scale(k,k);c.translate(-L,-T);
 if(isFar()){
 const target=hover>=0?floor(hover/4):pointer&&!dragging.size?islandAt(...toWorld(px*width,py*height)):-1;
 view.classList.toggle('inspect',target>=0);
 for(let i=0;i<5;i++){
 const m=island(i);
 if(m.left>R||m.left+W*m.s<L)continue;
 if(i===target)halo(m.x,m.y,W*m.s*.6,'#ffdd87');
 c.drawImage(make(i),m.left,m.top,W*m.s,H*m.s)
 }
 }else for(let i=start;i<=stop;i++)c.drawImage(make(i),i*W,0,W,H);
 if(!isFar()){
 for(let i=start;i<=stop;i++)weather(i,t,k,dt);
 if(!trip)drawPrints(t,k);
 }
 if(!trip&&pointer&&!dragging.size&&!isFar()&&hover<0&&t>messageEnd){
 const [x,y]=toWorld(px*width,py*height);const r=terrain(x,y);
 if(r&&py>.13&&py<.86){
 halo(x,y,55/k,'#fff8c27c');ellipse(x,y,9/k,4.8/k,'#623514a8',false,1.6/k)
 }}
 if(!isFar())for(let j=0;j<100;j++){
 const y=(j%2?610:10)+((j*71)%80),x=(j*79+sin(j+t/1700)*17)%1000;
 c.strokeStyle='rgba(255,238,179,'+(.36+.26*sin(j+t/900))+')';c.lineWidth=1.5;
 for(let i=start;i<=stop;i++){const X=x+i*W;c.beginPath();c.moveTo(X,y);c.quadraticCurveTo(X+12,y-4,X+22,y);c.stroke()}
 }
 c.restore();
 atmosphere(t,L,T,k,!!trip||!!camera);
 const cx=width*(.38+.24*px),cy=height*(.38+.24*py);
 const glow=c.createRadialGradient(cx,cy,12,cx,cy,max(width,height)*.73);
 glow.addColorStop(0,'#fff0ba29');glow.addColorStop(.52,'#522d0907');glow.addColorStop(1,'#1f10038c');c.fillStyle=glow;c.fillRect(0,0,width,height);
 bossRoute(t,k,L,T);
 pulses=pulses.filter(p=>t-p.start<1700);
 for(const p of pulses){
 const u=(t-p.start)/1700,water=p.type==='water';
 for(let j=0;j<3;j++){
 const q=u-j*.12;if(q<=0)continue;
 c.globalAlpha=(1-q)**2;
 const x=(p.x-L)*k,y=(p.y-T)*k,r=3+q*90;
 ellipse(x,y,r,r*(water?.42:1),water?'#fff6ce':red,false,2);
 if(water)ellipse(x,y+2,r,r*.42,'#56483299');
 c.globalAlpha=1
 }}
 if(dirty&&!trip)drawPins(L,T,k)
}
if(!ru){
 for(const [selector,value] of Object.entries({
   '.brand strong':'The Fifth Point','#leave':'‹ Menu','#prologue':'Story','#chapter':'Chapter',
   '#atlas':'Full route','#options':'Battle settings','.foot>span:first-child':'Touch land to find a seal',
   'dialog .bar span':'The Fifth Point / Chronicle'
 }))root.querySelector(selector).textContent=value;
 for(const [id,value] of Object.entries({view:'Map. Pan using arrow keys. Zoom with plus and minus.',exit:'Close',home:'Centre map',minus:'Zoom out',plus:'Zoom in'})){
   $(id).ariaLabel=value;$(id).title=value
 }
}
function book(content){
 $('book').innerHTML=content+'<button class="action" id="back">'+tr('Back to map','К карте')+'</button>';
 $('back').onclick=()=>scrollBox.close();
 if(!scrollBox.open)scrollBox.showModal();
 scrollBox.scrollTop=0
}
function chapterIntro(i){
 const e=data[i];
 book('<div class="eyebrow">'+chapters[i]+' · '+e.tag+'</div><h2>'+e.title+'</h2><p>'+data[i-1].ending+'</p><p>'+e.intro+'</p><p class="mini">'+e.field+'</p>')
}
function openBook(i){
 const e=data[i];
 let html='<div class="eyebrow">'+chapters[i]+' · '+e.tag+'</div><h2>'+e.title+'</h2><p>'+e.intro+'</p><p class="mini">'+e.field+'</p>';
 e.people.forEach(([name,role,bio,move],j)=>{
   html+='<article><div>'+face(i,j)+'</div><div><h3>'+name+' · '+role+'</h3><p>'+bio+'</p><p class="mini">'+move+'</p>'+
    (j===3?'<blockquote>'+e.quote+'</blockquote><h3>'+e.power+'</h3><p>'+e.rule+'</p><p><b>'+tr('Counterplay','Как победить')+'</b> · '+e.counter+'</p>':'')+'</div></article>'
 });
 if(beaten.has(i*4+3))html+='<p>'+e.ending+'</p>';
 book(html)
}
function epilogue(){
 if(!beaten.has(19))return;
 delete journey.arrival;save();
 book('<div class="eyebrow">'+tr('Epilogue','Эпилог')+'</div><h2>'+tr('Where will the fifth point go?','Куда поставить пятую точку?')+'</h2><p>'+data[4].ending+'</p>'+
   endings.map(([place],i)=>'<button class="action" data-end="'+i+'">'+(journey.endings.includes(i)?'✓ ':'')+place+'</button>').join(''));
 $('book').querySelectorAll('[data-end]').forEach(b=>b.onclick=()=>{
   const n=+b.dataset.end;
   if(!journey.endings.includes(n))journey.endings.push(n);
   save();fx('stamp');
   book('<div class="eyebrow">'+tr('The Fifth Point','Пятая точка')+'</div><h2>'+endings[n][1]+'</h2><p>'+endings[n][2]+'</p><p class="mini">'+tr('Endings','Финалы')+' · '+journey.endings.length+'/2</p>')
 })
}
$('exit').onclick=()=>scrollBox.close();
$('chapter').onclick=()=>{if(!trip)openBook(index)};
$('prologue').onclick=()=>{
 if(trip)return;
 book('<h2>'+tr('The Fifth Point','Пятая точка')+'</h2>'+prologue+'<h3>'+data[0].title+'</h3><p>'+data[0].intro+'</p>');
};
let warmup;
function warmTiles(){
 clearTimeout(warmup);
 if(!active || tiles.filter(Boolean).length===5)return;
 warmup=setTimeout(()=>{
   if(!active)return;
   if(!camera&&!trip&&!dragging.size&&!document.hidden){
     for(let i=0;i<5;i++)if(!tiles[i]){make(i);break}
   }
   warmTiles()
 },850)
}
function suspend(){
 active=false;clearTimeout(warmup);cancelAnimationFrame(animation);
 if(scrollBox.open)scrollBox.close();
 clearTimeout(timer);trip=null;camera=null;dragging.clear();pointer=false;hover=-1;
 spot.style.visibility='';host.hidden=true
}
new ResizeObserver(resize).observe(view);
return function open(result){
 host.hidden=false;active=true;resize();clearLife();note('');$('hint').textContent='';
 beaten=new Set(journey.wins);branch=journey.allies;
 found.clear();
 for(const i of journey.seals){found.add(i);memos[i].classList.add('found')}
 $('count').textContent=tr('Seals ','Печати ')+found.size+'/5';
 const id=journey.cursor,i=floor(id/4),arrival=journey.arrival;
 center(arrival??i);pick(i,id%4);
 if(arrival===4)epilogue();
 else if(arrival!=null){make(arrival);transition(arrival)}
 else if(result==='loss')note(tr('Regroup and try again','Перестрой войско и попробуй снова'));
 else if(id%4===1 && !branch[i])note(tr('Choose the high or low road','Выбери верхнюю или нижнюю дорогу'),4400);
 else if(id%4===3 && branch[i])note(tr('Ally','Союзник')+' · '+data[i].people[branch[i]][0]);
 else if(!id&&!beaten.size)note(tr('The road begins at the mill','Путь начинается у мельницы'));
 cancelAnimationFrame(animation);draw(performance.now());warmTiles();
};
}
