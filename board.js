import { BOARD_HEXES, getHomeBaseOwner, getOpponent, getPassivePreview, hexIndex, hexDistance } from './engine.js';
import { shared, weather, affected } from './arts.js';
import { t } from './sound.js';
import { shape } from './words.js';
const SVG_NS = 'http://www.w3.org/2000/svg',
  HEX_SIZE = 32,
  SQRT3 = Math.sqrt(3);
const el = { hexBoard: document.querySelector('#hex-board') },
  hexNodes = [];
function hexToPixel(q, r, size = HEX_SIZE) {
  return {
    x: size * SQRT3 * (q + r * 0.5),
    y: size * 1.5 * r,
  };
}

function pointyHexPoints(radius) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(radius * Math.cos(angle)).toFixed(2)},${(radius * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function createSvgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

// --- Build 91-Hex SVG Board Once ---
function initHexBoardSVG() {
  el.hexBoard.replaceChildren();
  hexNodes.length = 0;

  const outerPts = pointyHexPoints(HEX_SIZE - 1.8);
  const innerPts = pointyHexPoints(HEX_SIZE - 6);
  const gradients = createSvgEl('defs');
  for (const [id, top, bottom] of [
    ['neutral', '#fff6db', '#ebd8b7'],
    ['gold', '#ffe8a3', '#dca653'],
    ['blue', '#437591', '#193b58'],
    ['red', '#ce5234', '#892519'],
  ]) {
    const gradient = createSvgEl('linearGradient', { id, x2: '0%', y2: '100%' });
    gradient.append(
      createSvgEl('stop', { offset: 0, 'stop-color': top }),
      createSvgEl('stop', { offset: 1, 'stop-color': bottom }),
    );
    gradients.append(gradient);
  }
  el.hexBoard.append(gradients);

  for (const h of BOARD_HEXES) {
    const { x, y } = hexToPixel(h.q, h.r);
    const g = createSvgEl('g', {
      class: 'hex-cell',
      transform: `translate(${x.toFixed(2)}, ${y.toFixed(2)})`,
      'data-q': h.q,
      'data-r': h.r,
      role: 'gridcell',
      'aria-label': `Hex ${h.q},${h.r}`,
    });

    const poly = createSvgEl('polygon', { class: 'hex-poly', points: outerPts });
    const inner = createSvgEl('polygon', { class: 'hex-inner', points: innerPts });
    const topTxt = createSvgEl('text', { class: 'hex-text hex-top', x: 0, y: -14 });
    const centerTxt = createSvgEl('text', { class: 'hex-text hex-center', x: 0, y: 1 });
    const botTxt = createSvgEl('text', { class: 'hex-text hex-bot', x: 0, y: 16 });
    const titleEl = createSvgEl('title');
    titleEl.textContent = `(${h.q}, ${h.r})`;

    const marker = createSvgEl('use', { x: -12, y: -12, width: 24, height: 24 });
    const depth = createSvgEl('polygon', { class: 'depth', points: outerPts, transform: 'translate(0 2.4)' });
    g.append(titleEl, depth, poly, inner, marker, topTxt, centerTxt, botTxt);

    const crack = createSvgEl('path', {
      class: 'crack',
      d: 'M-10 -23L-6 -9L3 -5L-4 4L6 10L0 23M-4 4L-20 8M3 -5L17 -13',
    });
    const slash = createSvgEl('path', { class: 'slash', d: 'M-25 21L3 -7L30 -20L4 0Z' });
    g.append(crack, slash);
    el.hexBoard.append(g);
    hexNodes.push({ g, marker, topTxt, centerTxt, botTxt, titleEl });
  }
}
initHexBoardSVG();
export function mini(m, cls = '') {
  const pts = m.map((c) => hexToPixel(c.q, c.r, 10)),
    xs = pts.map((c) => c.x),
    ys = pts.map((c) => c.y);
  const dim = (a) => Math.max(...a) - Math.min(...a) + 22;
  return (
    '<svg class="mini ' +
    cls +
    '" viewBox="' +
    [Math.min(...xs) - 11, Math.min(...ys) - 11, dim(xs), dim(ys)].join(' ') +
    '">' +
    pts
      .map(
        (c) =>
          '<polygon fill="currentColor" transform="translate(' +
          c.x +
          ',' +
          c.y +
          ')" points="' +
          pointyHexPoints(9) +
          '"/>',
      )
      .join('') +
    '</svg>'
  );
}
export function draw(s, p, move, other, target, phase, cl, hints = {}) {
  el.hexBoard.setAttribute('viewBox', s.config.blitz ? '-199 -180 398 360' : '-312 -280 624 560');
  el.hexBoard.setAttribute('aria-label', s.config.blitz ? 'Blitz · 37' : t('Board · 91', 'Поле · 91'));
  const opp = getOpponent(p),
    upcoming = weather(s, s.turn + 1),
    reveal = ['reveal', 'end', 'replay'].includes(phase);
  const prev = s.lastMove[p]?.cells || [],
    theirs = s.lastMove[opp]?.cells || [];
  const passive = cl ? getPassivePreview(s, p, move, cl).cells : [];
  for (const c of s.cells) {
    const { g, marker, topTxt, centerTxt, botTxt, titleEl } = hexNodes[c.idx],
      home = getHomeBaseOwner(c.q, c.r);
    g.style.display = c.terrain === 'outside' ? 'none' : '';
    if (c.terrain === 'outside') {
      g.setAttribute('class', 'offboard');
      continue;
    }
    const has = (a) => !!shared([c], a || []);
    const selected = has(move),
      enemy = has(other),
      def = passive.find((n) => n.q === c.q && n.r === c.r);
    const marked=hints.omen && !hints.omen.cancelled && has(hints.omen.marks);
    const classes = [
      marked && 'foretold',
      'hex-cell',
      c.terrain,
      c.point && 'objective',
      c.owner && 'owner-' + c.owner,
      c.isolatedTurns && 'isolated',
      c.shell && 'shell',
      has(hints.fixed) && 'pinned',
      has(hints.lifts) && 'can-counter',
      (selected && move.length === 6 && has([move[5]]) ||
        reveal && [prev, theirs].some(m => m.length === 6 && has([m[5]]))) && 'sixth',
      hints.live && selected && 'living',
      c.hidden && 'fogged',
      c.crater && 'crater',
      c.fortified && 'fortified',
      c.gold && 'repaired',
      has(target) && 'target',
      !reveal && has(prev) && 'past',
      !reveal && phase !== 'shift' && has(theirs) && 'ghost-opp',
      enemy && 'enemy' + opp,
      selected && 'selected-' + p,
      has(prev) && reveal && 'reveal-' + p,
      has(theirs) && reveal && 'reveal-' + opp,
      reveal && has(prev) && has(theirs) && 'reveal-overlap',
      def && 'preview-' + def.type.toLowerCase(),
      selected && enemy && 'clash',
      !reveal && affected(c, upcoming) && 'danger',
    ];
    g.setAttribute('class', classes.filter(Boolean).join(' '));
    let trace = g.querySelector('.ink-trace');
    if (selected || enemy) {
      const neighbors = (selected ? move : other).filter(
        (x) => Math.max(Math.abs(x.q - c.q), Math.abs(x.r - c.r), Math.abs(x.r + x.q - c.q - c.r)) === 1,
      );
      const path = neighbors
        .map((x) => {
          const { x: u, y: v } = hexToPixel(x.q - c.q, x.r - c.r);
          return 'M' + u * 0.29 + ' ' + v * 0.29 + 'L' + u * 0.43 + ' ' + v * 0.43;
        })
        .join(' ');
      if (!trace) {
        trace = createSvgEl('path');
        g.insertBefore(trace, marker);
      }
      if (trace.getAttribute('d') !== path) {
        trace.setAttribute('d', path);
        trace.setAttribute('class', 'ink-trace ' + (selected ? p : opp) + ' paint');
      }
    } else trace?.remove();
    const icon = c.crater
      ? null
      : home
        ? 'keep'
        : c.point
          ? c.point.type.toLowerCase()
          : c.lantern
            ? 'flag'
            : c.terrain === 'ruin'
              ? null
              : c.terrain || (c.fortified && !c.hidden && 'armor');
    if (icon) marker.setAttribute('href', '#' + icon);
    else marker.removeAttribute('href');
    topTxt.textContent = g.classList.contains('sixth') ? 'VI' : c.shell ? '◈' : c.bastion ? '◆' :
      c.fortified ? '◇' : c.isolatedTurns ? '⊘' : '';
    centerTxt.textContent = c.crater
      ? '×'
      : c.hidden
        ? '?'
        : selected && !icon
          ? move.findIndex((n) => n.r === c.r && n.q === c.q) + 1
          : '';
    botTxt.textContent = c.point
      ? '+' + c.point.vp
      : c.lantern
        ? '+1'
        : affected(c, upcoming) && !reveal
          ? '!'
          : enemy
            ? '●'
            : '';
    if (c.barrier) botTxt.textContent='×'+c.barrier;
    if (marked && hints.omen.id===11) botTxt.textContent=c.r===0?'I':'II';
    titleEl.textContent = [
      marked && t('Boss target','Цель босса'),
      c.barrier && t('Barrier','Заслон')+' × '+c.barrier,
      c.q + ', ' + c.r,
      home && t('Keep', 'База'),
      c.shell && t('Turtle armor', 'Панцирь'),
      c.fortified && t('Armor', 'Броня'),
      has(hints.fixed) && t('Fixed', 'Закреплено'),
      c.crater ? t('Crater', 'Кратер') : c.gold ? t('Kintsugi', 'Кинцуги') : null,
      c.point && '+' + c.point.vp,
      c.owner,
      c.isolatedTurns ? t('Supply cut', 'В окружении') : null,
    ]
      .filter(Boolean)
      .join(' · ');
    g.setAttribute('aria-label', titleEl.textContent);
    g.setAttribute('aria-selected', String(selected));
  }
  battlefield(s, p, move, other, phase, reveal, hints);
  decorate(s, move, p, hints, reveal, phase);
}
export function input(click) {
  const svg = el.hexBoard;
  const point = (node) => {
    let g = node?.closest('.hex-cell');
    return g ? { q: +g.dataset.q, r: +g.dataset.r } : null;
  };
  let down = false,
    start;
  svg.oncontextmenu = (e) => e.preventDefault();
  svg.onpointerdown = (e) => {
    const c = point(e.target);
    if (!c) return;
    e.preventDefault();
    down = true;
    start = c;
    click(c, e.button === 2 ? 'erase' : 'press');
  };
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const c = point(document.elementFromPoint(e.clientX, e.clientY));
    if (!c || shared([c], [start])) return;
    start = c;
    click(c, 'drag');
  });
  for (const k of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(k, () => (down = false));
  let cursor = 45;
  svg.setAttribute('tabindex', '0');
  svg.onkeydown = (e) => {
    const c = BOARD_HEXES[cursor];
    if (e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      click(c, 'press');
      return;
    }
    let v = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!v) return;
    e.preventDefault();
    let next = hexIndex(c.q + v[0], c.r + v[1]);
    if (next < 0 || hexNodes[next].g.style.display === 'none') return;
    hexNodes[cursor].g.removeAttribute('data-focus');
    cursor = next;
    hexNodes[cursor].g.setAttribute('data-focus', 'true');
  };
  svg.onfocus = () => {
    if (hexNodes[cursor].g.style.display === 'none') cursor = 45;
    hexNodes[cursor].g.setAttribute('data-focus', 'true');
  };
  svg.onblur = () => hexNodes[cursor].g.removeAttribute('data-focus');
}

// Draw only the exposed edges so a connected formation reads as a single silhouette.
function outline(cells) {
  const points = pointyHexPoints(HEX_SIZE).split(' ');
  const directions = [[1,0], [0,1], [-1,1], [-1,0], [0,-1], [1,-1]];
  return cells.map(({q,r}) => {
    const {x,y} = hexToPixel(q,r);
    const point = i => {
      const [u,v] = points[i % 6].split(',').map(Number);
      return (x+u).toFixed(1) + ' ' + (y+v).toFixed(1);
    };
    return directions.map(([dq,dr],i) => cells.some(c => c.q === q+dq && c.r === r+dr)
      ? '' : 'M' + point(i) + 'L' + point(i+1)).join('');
  }).join('');
}
const layer = createSvgEl('g', {class:'brush-layer', 'aria-hidden':'true', 'pointer-events':'none'});
el.hexBoard.append(layer);
const glyph = {
  SPEAR: 'M0 -10L5 0L1.4 -2V9H-1.4V-2L-5 0Z',
  SHIELD: 'M0 -9L8 -6Q8 5 0 10Q-8 5 -8 -6ZM0 -5V6Q4 3 4 -3Z',
  PINCER: 'M-4 -10L-3 -2L-6 -4Q-6 3 0 5Q6 3 6 -4L3 -2L4 -10L9 -5Q10 5 2 8L2 10H-2V8Q-10 5 -9 -5Z',
};
const at = c => {
  const {x,y} = hexToPixel(c.q,c.r);
  return 'translate(' + x + ' ' + y + ')';
};
function showVoid(holes) {
  layer.querySelectorAll('.void-hint').forEach(n => n.remove());
  for (const c of holes) {
    const g = createSvgEl('g', {class:'void-hint', transform:at(c)});
    const text = createSvgEl('text', {class:'hex-text', y:-31});
    text.textContent = t('Void +1?', 'Пустота +1?');
    g.append(createSvgEl('polygon', {points:pointyHexPoints(28)}), text);
    layer.append(g);
  }
}
function decorate(s, move, p, hints, reveal, phase) {
  layer.replaceChildren();
  const svg = el.hexBoard;
  svg.onpointerover = svg.onpointerleave = null;
  if (move.length) {
    const d = outline(move);
    for (const cls of ['border-wash','border-ink '+p]) layer.append(createSvgEl('path', {d, class:cls}));
  }
  for (const {c, cls, best} of hints.options || []) {
    const g = createSvgEl('g', {transform:at(c) + (c.point || c.terrain || c.fortified || c.bastion ? ' translate(14 -13)' : ''),
      class:'class-mark ' + cls + (best ? ' best' : '')});
    g.append(createSvgEl('circle',{r:12}), createSvgEl('path',{d:glyph[cls],'fill-rule':'evenodd'}));
    layer.append(g);
    const node = hexNodes[c.idx];
    node.titleEl.textContent += ' · ' + shape(cls);
    node.g.setAttribute('aria-label', node.titleEl.textContent);
  }
  if (hints.voids) {
    const inspect = c => showVoid(hints.voids(c));
    inspect();
    svg.onpointerover = e => {
      const node = e.target.closest('.hex-cell');
      if (node) inspect({q:+node.dataset.q,r:+node.dataset.r});
    };
    svg.onpointerleave = () => inspect();
  }
  if (!reveal) return;
  const h = s.history.at(-1);
  if (!h) return;
  for (const [k, trace] of Object.entries(h.traces || {})) {
    const a = hexToPixel(trace.from.q, trace.from.r), b = hexToPixel(trace.to.q,trace.to.r);
    const d = 'M'+a.x+' '+a.y+'Q'+((a.x+b.x)/2+22)+' '+((a.y+b.y)/2-19)+' '+b.x+' '+b.y;
    layer.append(createSvgEl('path',{d, class:'shift-stroke '+k,pathLength:1}));
  }
  for (const c of h.clashes || []) {
    const splash = createSvgEl('g',{transform:at(c)});
    for (let i=0;i<8;i++) {
      const ray = createSvgEl('g',{transform:'rotate('+(i*45+8)+')'});
      ray.append(createSvgEl('ellipse',{cx:0,cy:0,rx:1+i%3,ry:3+i%4,class:'drop '+c.winner}));
      splash.append(ray);
    }
    layer.append(splash);
    if (c.supportA != null) {
      const score = createSvgEl('text', {transform:at(c), class:'hex-text support', y:-19});
      score.textContent = c['support'+p] + ' / ' + c['support'+getOpponent(p)];
      layer.append(score);
    }
  }
  for (const c of h.points || []) {
    if (!c.owner) continue;
    const g = createSvgEl('g',{transform:at(c)});
    if (c.vp === 2) g.append(createSvgEl('circle',{class:'crown-wave',r:22}));
    const n = createSvgEl('text',{class:'hex-text payout '+c.owner,y:-17});
    n.textContent = '+' + c.vp;
    g.append(n);
    layer.append(g);
  }
}

// Keep transients outside the hints layer. Pointer movement and timer updates
// may redraw the same board many times while a single strike is in flight.
const wind = createSvgEl('g', {'aria-hidden':true, 'pointer-events':'none', class:'field-wind'});
const flashes = createSvgEl('g', {'aria-hidden':true, 'pointer-events':'none'});
layer.before(wind, flashes);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const palette = {A:'#14669a',B:'#bf351d',CRATER:'#472a1e'};
const gold = '#ffcc56', ice = '#c7f6ff';
const glint = 'M0 -10Q1 -1 7 0Q1 1 0 10Q-1 1 -7 0Q-1 -1 0 -10Z';
let previousFrame;
const keyOf = c => c.q+','+c.r;

function atmosphere(s) {
  const points=s.cells.filter(c=>c.point && c.terrain!=='outside');
  const stamp=points.map(keyOf).join('|')+s.config.blitz;
  if(wind.dataset.stamp===stamp) return;
  wind.dataset.stamp=stamp;
  wind.replaceChildren();
  for (const c of points) {
    const g=createSvgEl('g',{transform:at(c)});
    const orbit=createSvgEl('g',{class:'beacon-orbit'});
    if(c.point.vp>1) orbit.append(createSvgEl('circle',{r:23,fill:'none',stroke:'#fff8b7','stroke-width':1.6,'stroke-dasharray':'27 9 3 33.25'}));
    orbit.append(createSvgEl('path',{d:glint,transform:'translate(0 -23) scale(.74)',fill:'#fffbd6',stroke:'#c67b18','stroke-width':1}));
    g.append(orbit);
    for(let i=0;i<3;i++) {
      const spark=createSvgEl('path',{class:'beacon-spark',d:glint,fill:'#fff7bd',stroke:'#db870e'});
      spark.style.animationDelay=(-i*1.17-c.idx*.3)+'s';
      spark.style.setProperty('--drift',(i-1)*14+'px');
      g.append(spark);
    }
    wind.append(g);
  }
  // Petals drift across the margins. Stagger start times to avoid a synchronized wave.
  const k=s.config.blitz ? .64 : 1;
  for(let i=0;i<12;i++){
    const side=i%2?1:-1;
    const g=createSvgEl('g',{transform:'translate('+side*(147+i*29%113)*k+' '+(-258+i*83%362)*k+')'});
    const leaf=createSvgEl('path',{d:'M-6 0Q-3 -5 2 -3L5 -1L3 0L6 1Q0 6 -6 0Z',class:'wind-leaf',
      fill:['#ab2b14','#d08428','#ab552f'][i%3]});
    leaf.style.animationDelay=(-2.3*i)+'s';
    leaf.style.animationDuration=(6+i%5)+'s';
    g.append(leaf);
    wind.append(g);
  }
}

function burstAt(c, delay, duration) {
  const g=createSvgEl('g',{transform:at(c)});
  flashes.append(g);
  const fade=g.animate([{opacity:0},{opacity:1,offset:.08},{opacity:1,offset:.63},{opacity:0}],
    {delay,duration,fill:'both'});
  fade.onfinish=()=>g.remove();
  return (tag,attrs,transforms,opacity=1)=>{
    const node=createSvgEl(tag,{...attrs,opacity});
    g.append(node);
    node.animate(transforms.map(transform=>({transform})),{delay,duration,easing:'cubic-bezier(.18,.65,.29,1)',fill:'both'});
    return node;
  };
}
function spray(add,count,color,reach) {
  for(let i=0;i<count;i++) {
    const turn='rotate('+(360*i/count+11*(i%3))+'deg) ';
    const end=reach*(.7+i%4*.12);
    add('path',{fill:i%3?color:'#fff6be',d:'M-1 0L0 -13L1.8 0L0 4Z'},
      [turn+'translateY(-4px) scale(.2)', turn+'translateY(-'+end*.65+'px)',turn+'translateY(-'+end+'px) scale(.28)']);
  }
}
function pulse(add,color,radius=26) {
  add('circle',{r:radius,stroke:color,'stroke-width':2,fill:'none'},['scale(.25)','scale(1)','scale(1.5)'],.85);
}
function stampCell(c,tone,delay,strong) {
  const add=burstAt(c,delay,strong?570:360);
  add('polygon',{points:pointyHexPoints(26),fill:tone,stroke:'#fff4c8','stroke-width':2},
    ['scale(.2)','scale(1.05)','scale(.94)'],.34);
  pulse(add,strong?gold:tone);
  spray(add,strong?10:5,tone,strong?56:38);
}

// Brush gestures are local to visible tiles, so a partial order in fog
// never draws a line through hidden cells.
function strike(c,side,cls,delay) {
  const add=burstAt(c,delay,525);
  const color=palette[side], light=side==='A'?ice:'#ffe290';
  if(cls==='SHIELD') {
    add('polygon',{points:pointyHexPoints(24),fill:color,stroke:light,'stroke-width':3},
      ['translateY(15px) scale(.4)','translateY(0) scale(1.1)','translateY(-8px) scale(1)'],.66);
    add('path',{d:glyph.SHIELD,fill:light,'fill-rule':'evenodd'},
      ['translateY(16px)','scale(1.65)','translateY(-12px) scale(1.4)']);
  } else if(cls==='PINCER') {
    for(const sign of [-1,1]) {
      add('path',{d:'M3 -31Q-43 -9 3 30Q-25 -5 3 -31Z',fill:color,stroke:light,'stroke-width':1.6},
        [45,13,0].map(x=>'scaleX('+sign+') translateX(-'+x+'px) rotate(-16deg)'));
    }
  } else {
    const turn='rotate('+(side==='A'?38:218)+'deg) ';
    add('path',{d:'M0 -50L7 -24L3 -28L-1 42L-4 -28L-7 -24Z',fill:color,stroke:light,'stroke-width':1.4},
      [turn+'translateY(43px) scale(.3)',turn+'translateY(-4px)',turn+'translateY(-36px) scale(.7)']);
  }
}
function impact(c,delay) {
  const add=burstAt(c,delay,620);
  pulse(add,'#ffeba1',39);
  spray(add,14,palette[c.winner]||gold,73);
  for(const angle of [49,-49]){
    const turn='rotate('+angle+'deg) ';
    add('path',{d:'M0 -62L5 -12L0 54L-4 2Z',fill:'#fffbd4',stroke:'#ed8d19','stroke-width':1.3},
      [turn+'scale(.15)',turn+'scale(1.15)',turn+'scale(.2 1)']);
  }
}
function armor(c,broken) {
  const add=burstAt(c,620,750);
  if(broken) {
    for(let i=0;i<6;i++){
      const turn='rotate('+(30+i*60)+'deg) ';
      add('path',{d:'M-10 -17L-3 -25L11 -21L1 -11Z',fill:gold,stroke:'#734323'},
        [turn,turn+'translateY(-23px) rotate(55deg)',turn+'translateY(-32px) rotate(118deg) scale(.38)']);
    }
  } else {
    for(const r of [20,25]) add('polygon',{points:pointyHexPoints(r),fill:'none',stroke:gold,'stroke-width':2.5},
      ['scale(1.5) rotate(-30deg)','scale(1)','scale(.97)']);
    add('path',{d:glint,fill:'#fffbd7'},['translate(-18px,8px)','translate(0,-20px)','translate(20px,-9px) scale(.4)']);
  }
}
function resolveEffects(s,h,before) {
  for(const side of ['A','B']) {
    const cells=[...(s.lastMove[side]?.cells||[])].sort((a,b)=>(side==='A'?1:-1)*(b.r-a.r));
    cells.forEach((c,i)=>strike(c,side,h['class'+side],40+i*49));
    if(h.skills?.[side]) for(const c of cells) {
      const add=burstAt(c,340,740);
      add('path',{d:'M-15 18L-6 -42L0 -29L9 -69L14 18Z',fill:gold},
        ['scaleY(.1)','scaleY(1.2)','translateY(-18px) scaleX(.5)'],.55);
    }
  }
  (h.clashes||[]).forEach((c,i)=>impact(c,300+i*40));
  if(before) for(const c of s.cells) {
    const old=before.cells[c.idx];
    if(!old || c.hidden || old.hidden || c.terrain==='outside') continue;
    if(c.owner && old.owner!==c.owner) {
      const add=burstAt(c,430+c.idx%5*35,540);
      add('polygon',{points:pointyHexPoints(27),fill:'none',stroke:c.owner==='A'?ice:'#ffbb69','stroke-width':4},
        ['scale(.16)','scale(1)','scale(.93)']);
      if(old.owner || c.point) spray(add,7,palette[c.owner],48);
    }
    if((old.bastion && !c.bastion) || (old.shell && !c.shell && c.owner!==old.owner) || (!old.crater && c.crater)) armor(c,true);
    else if((c.fortified && !old.fortified) || (c.gold && !old.gold) || (c.shell && !old.shell)) armor(c,false);
    if(c.barrier && !old.barrier) stampCell(c,'#6e3726',520,true);
  }
  if(h.boss?.count || h.boss?.broken) {
    const color=h.boss.broken?ice:'#aa2014';
    const focus=before?.omen?.marks?.length?before.omen.marks:[{q:0,r:0}];
    for(const c of focus){
      const add=burstAt(c,810,950);
      pulse(add,color,67);
      spray(add,16,color,88);
    }
  }
}
// The bot's placement order is arbitrary. Follow adjoining visible cells from
// its side of the board, starting a fresh stroke across any gap in the fog.
function unfoldOrder(other, side, step) {
  const direction = side==='B' ? 1 : -1;
  const remaining = [...other].sort((a,b)=>direction*(a.r-b.r || a.q-b.q));
  const painted = [];
  while (remaining.length) {
    const adjacent = c => painted.find(n=>hexDistance(c,n)===1);
    const index = remaining.findIndex(adjacent);
    const [c] = remaining.splice(Math.max(0,index),1);
    const from = adjacent(c);
    const {g} = hexNodes[hexIndex(c.q,c.r)];
    const delay = painted.length*step;
    const clash = g.classList.contains('clash');
    const tone = palette[side];

    // Fade away a copy of the underlying land. The real tile, its hit area
    // and its accessible name reflect the revealed order from the first frame.
    const land = createSvgEl('g',{transform:at(c),class:g.getAttribute('class')});
    land.classList.remove('enemy'+side,'clash','can-counter');
    for (const node of g.children) {
      if (node.tagName==='title' || node.textContent==='●' ||
          node.classList.contains('ink-trace') && !clash) continue;
      land.append(node.cloneNode(true));
    }
    flashes.append(land);
    land.animate([{opacity:.9},{opacity:0}],{
      delay,duration:step*3.6,easing:'ease-in-out',fill:'both',
    }).onfinish=()=>land.remove();

    // Draw the brush tip from the adjoining edge and settle on the tile rim.
    const delta = from ? hexToPixel(from.q-c.q,from.r-c.r) : {x:0,y:-direction*36};
    const start = 'translate('+delta.x*.5+'px,'+delta.y*.5+'px)';
    const add = burstAt(c,delay,step*4.3);
    add('circle',{r:23,fill:tone},[start+' scale(.05)','scale(.95)','scale(1.06)'],.46);
    add('polygon',{points:pointyHexPoints(26),fill:'none',stroke:clash?gold:'#ffebbe','stroke-width':clash?3:1.8},
      [start+' scale(.08)','scale(.86)','scale(1)']);
    if(clash) pulse(add,gold,25);
    painted.unshift(c);
  }
}
function battlefield(s,p,move,other,phase,reveal,hints) {
  const prev=previousFrame;
  const keys=new Set(move.map(keyOf));
  const turn=s.history.length;
  previousFrame={phase,keys,turn,cells:s.cells,omen:hints.omen};
  if(reduced.matches || typeof flashes.animate!=='function') {
    flashes.replaceChildren();
    return;
  }
  atmosphere(s);
  const changed=prev?.phase!==phase || prev.turn!==turn;
  if(changed || (phase==='shift' && (keys.size!==prev.keys.size || move.some(c=>!prev.keys.has(keyOf(c)))))) {
    flashes.replaceChildren();
  }
  if(reveal) {
    const h=s.history.at(-1);
    if(changed && h) resolveEffects(s,h,prev?.turn===turn-1?prev:null);
  } else if(changed && phase==='shift'){
    const step = s.config.untimed ? 112 : s.config.blitz ? 55 : 78;
    unfoldOrder(other,getOpponent(p),step);
  } else if(!changed) {
    for(const c of move) if(!prev.keys.has(keyOf(c))) stampCell(c,palette[p],0,move.length>=5);
  }
}
