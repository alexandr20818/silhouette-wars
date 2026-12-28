// Campaign state is separate from battle state. Only results from a finished duel
// advance the route. Legacy province clears unlock the corresponding chapters.
import { CLASS_META, hexDistance, isHexConnected } from './classifier.js';
import { shared, objective } from './arts.js';
import { provinces } from './missions.js';

const valid = (v, limit) => Number.isInteger(v) && v >= 0 && v < limit;
export function restoreJourney(data, cleared = 0) {
  const journey = { wins: [], allies: [0,0,0,0,0], seals: [], endings: [], cursor: 0 };
  const wins = new Set(Array.isArray(data?.wins) ? data.wins : []);
  for (let i=0; i<5; i++) {
    const start = i*4;
    if (i && !journey.wins.includes(start-1)) break;
    if (wins.has(start)) {
      journey.wins.push(start);
      const choices = [1,2].filter(n => wins.has(start+n));
      journey.allies[i] = choices.includes(data?.allies?.[i]) ? data.allies[i] : choices[0] || 0;
      journey.wins.push(...choices.map(n => start+n));
    }
    if (i < cleared || (journey.allies[i] && wins.has(start+3))) journey.wins.push(start+3);
  }
  journey.seals = [0,1,2,3,4].filter(i => data?.seals?.includes?.(i) && chapterOpen(journey,i));
  if (journey.wins.includes(19)) journey.endings = [0,1].filter(i => data?.endings?.includes?.(i));
  const chapter = Math.min(4, journey.wins.filter(n => n%4 === 3).length);
  journey.cursor = valid(data?.cursor,20) && unlocked(journey,data.cursor) ? data.cursor : nextEncounter(journey,chapter);
  if (valid(data?.arrival,5) && journey.wins.includes(data.arrival*4+3)) journey.arrival=data.arrival;
  return journey;
}
export function chapterOpen(j,i) {
  return valid(i,5) && (!i || j.wins.includes(4*i-1));
}
export function unlocked(j,id) {
  const i=Math.floor(id/4), n=id%4;
  return valid(id,20) && chapterOpen(j,i) &&
    (!n || j.wins.includes(id) || (n===3 ? !!j.allies[i] : j.wins.includes(i*4)));
}
export function nextEncounter(j,i) {
  const start=4*i;
  return start+(!j.wins.includes(start) ? 0 : j.allies[i] ? 3 : 1);
}
export function award(j,id) {
  if (!unlocked(j,id) || j.wins.includes(id)) return false;
  const i=Math.floor(id/4), n=id%4;
  j.wins.push(id);
  if (n===1 || n===2) j.allies[i] ||= n;
  if (n===3) j.arrival=i;
  j.cursor=n===3 ? Math.min(19,id+1) : nextEncounter(j,i);
  return true;
}
const orders = [
  ['akira','tomoe','ren','ren'], ['tomoe','akira','akira','tomoe'],
  ['akira','tomoe','akira','akira'], ['ren','tomoe','akira','tomoe'],
  ['tomoe','ren','akira','ren']
];
export function encounter(id, ally=0, difficulty='hard') {
  const i=Math.floor(id/4), n=id%4, boss=n===3;
  return {
    ...provinces[i], encounter:id, ally:boss?ally:0,
    difficulty,
    level: difficulty==='easy' ? (i<2 ? (boss?'tactical':'easy') : (boss?'predictor':'tactical'))
      : difficulty==='normal' ? (boss && i>=2 ? 'master' : boss || i>=2 ? 'predictor' : 'tactical')
      : 'master',
    vpToWin:provinces[i].vpToWin+(boss?2:0), generalB:orders[i][n],
    fog:i===3, shifting:false, siege:true, combos:true, generals:true, blitz:false,
  };
}

// Public forecast is shared by the board, the AI and the turn resolver.
export function forecast(s) {
  const {encounter:id,ally}=s.config;
  if (id%4!==3) return null;
  const t=s.turn, last=s.lastMove.A, prior=s.history;
  const event={id, marks:[], due:t, cancelled:false};
  if (id===3) {
    if (t>8) return null;
    event.due=t+t%2;
    event.marks=[{q:event.due%4===2?-3:3,r:0}];
  } else if (id===7) {
    if (t>6) return null;
    event.due=t<=2?2:6;
    event.marks=[{q:event.due===2?-1:1,r:0},{q:event.due===2?0:-1,r:1}];
    event.duration=ally===1 && event.due===2?1:2;
  } else if (id===11) {
    if (t>9) return null;
    event.due=Math.ceil(t/3)*3;
    const q=event.due===6?3:-3;
    event.marks=[{q,r:0},{q:q<0?-3:2,r:1}];
  } else if (id===15) {
    if (!last) return null;
    event.match=last.shapeClass;
  } else if (id===19) {
    if (!last || prior.some(h=>h.boss?.broken)) return null;
    event.advanced=Math.max(s.vp.A,s.vp.B)>=7;
    if (!event.advanced && t%3) return null;
    event.match=event.advanced?last.shapeClass:last.shapeName;
    event.marks=last.cells.slice(0,5);
  } else return null;
  event.cancelled=ally===1 && id!==7 && !prior.some(h=>h.boss?.cancelled);
  return event;
}
export function applyBoss(state,next,e) {
  const board=next.cells;
  for (const c of board) if (c.barrier && --c.barrier===0) {
    c.blocked=false;
    c.terrain=null;
    delete c.barrier;
  }
  const f=forecast(state);
  if (!f || f.due!==state.turn) return;
  const event=e.boss={id:f.id,cancelled:f.cancelled,count:0};
  if (f.cancelled) return;
  const [first,second]=f.marks.map(pos=>board.find(c=>c.q===pos.q && c.r===pos.r));
  const free=c=>c && !c.owner && !c.point && !c.blocked && !c.crater && Math.abs(c.r)<5;
  if (f.id===3 && first.owner==='B') event.count=1;
  if (f.id===7) for (const c of [first,second]) {
    if (!free(c) || !isHexConnected(board.filter(x=>x!==c && !x.blocked && !x.crater))) continue;
    Object.assign(c,{blocked:true,terrain:'mountain',barrier:f.duration});
    event.count++;
  }
  if (f.id===11 && first.owner==='B' && free(second)) {
    second.owner='B';
    second.isolatedTurns=hexDistance(first,second)===1 && !first.isolatedTurns?0:1;
    event.count=1;
  }
  if (f.id===15 && e.classA===f.match) {
    const targets=board.filter(c=>c.owner==='B' && !c.isolatedTurns)
      .sort((a,b)=>(b.point?.vp||0)-(a.point?.vp||0) || Number(a.fortified)-Number(b.fortified) || b.r-a.r);
    for (const c of targets.slice(0,2)) {c.fortified=true;event.count++}
  }
  if (f.id===19) {
    if ((f.advanced?e.classA:e.shapeNameA)===f.match) event.count=1;
    else if (f.advanced && shared(state.lastMove.A.cells.slice(0,5),e.moveA.slice(0,5))===4) event.broken=true;
  }
  if (f.id===3 || f.id===19) e.vpGained.B+=event.count;
}

// Individual priorities only use public information, before the player submits.
export function storyBias(s,move,f) {
  const id=s.config.encounter;
  if (!valid(id,20)) return 0;
  const cells=move.cells, cls=move.shapeClass;
  const preferred=['SPEAR','SHIELD',null,null,'SHIELD','SPEAR','PINCER','SHIELD','SPEAR','PINCER','SPEAR',null,
    'SPEAR',CLASS_META[s.lastMove.A?.shapeClass]?.losesTo,'SPEAR',null,'SHIELD',null,'PINCER',null][id];
  let score=cls===preferred?4:0;
  for (const c of cells) {
    const flank=Math.abs(c.q+c.r/2);
    if ([2,8,12,17].includes(id) && !c.r && Math.abs(c.q)===3) score+=6;
    if ([0,4,7].includes(id) && !c.r && !c.q) score+=4;
    if ([5,6,8,14].includes(id)) score+=flank*.55;
    if ([10,16].includes(id) && c.r>=4) score+=3;
    if (id===17 && move.shapeName===objective(s).code) score+=1;
  }
  if (f && !f.cancelled && [3,11].includes(id) && shared(cells,[f.marks[0]])) score+=18;
  return score;
}
