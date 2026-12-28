import assert from 'node:assert/strict';
import { encounter, forecast, applyBoss, unlocked, restoreJourney, award } from './campaign.js';
import { createInitialState, cloneState, getCell, validateMove, playerView, resolveTurn, createRng } from './engine.js';
import { botPlan, botShift, visiblePlan, defaults, Duel } from './match.js';
import { botOrder } from './bot.js';
import { classifyPentahex } from './classifier.js';

const reload=j=>restoreJourney(JSON.parse(JSON.stringify(j)));
for(const road of [1,2]) {
  let journey=restoreJourney();
  for(let i=0;i<5;i++){
    const start=i*4;
    assert(!award(journey,start+1));
    assert(!award(journey,start+3));
    assert(!unlocked(journey,start+4));
    assert(award(journey,start));
    assert(!unlocked(journey,start+3));
    assert(award(journey,start+road));
    assert(award(journey,start+3-road));
    journey=reload(journey);
    assert.equal(journey.allies[i],road);
    assert.equal(journey.cursor,start+3);
    assert(award(journey,start+3));
    assert(!award(journey,start+3));
    journey=reload(journey);
    assert.equal(journey.arrival,i);
    assert.equal(journey.cursor,Math.min(19,start+4));
    delete journey.arrival;
  }
  assert.equal(journey.wins.length,20);
  assert(!unlocked(journey,20));
  assert.equal(reload({...journey,endings:[0,1],seals:[0,4]}).endings.length,2);
}
assert.equal(restoreJourney(null,3).cursor,12);
assert(!unlocked(restoreJourney({wins:[19],cursor:19}),19));
const start=(id,turn,ally=0)=>{
  const s=createInitialState({...defaults,...encounter(id,ally)});
  s.turn=turn;
  return s;
};
function power(s,e={}){
  const n=cloneState(s), event={vpGained:{A:0,B:0},...e};
  applyBoss(s,n,event);
  n.history.push({boss:event.boss});n.turn++;
  return {n,event};
}
for(const ally of [0,1,2]){
  const s=start(3,2,ally);
  getCell(s.cells,-3,0).owner='B';
  assert.equal(s.art.A.seals,Number(ally===2));
  assert.equal(power(s).event.vpGained.B,Number(ally!==1));
  assert.equal(power({...s,turn:1}).event.vpGained.B,0);
  const pass=start(7,2,ally);
  getCell(pass.cells,0,1).owner='A';
  let {n}=power(pass);
  assert.equal(getCell(n.cells,0,1).blocked,false);
  assert.equal(getCell(n.cells,-1,0).barrier,ally===1?1:2);
  assert(!getCell(pass.cells,-1,0).blocked);
  n=power(n).n;
  assert.equal(getCell(n.cells,-1,0).blocked,ally!==1);
  assert(!getCell(power(n).n.cells,-1,0).blocked);
  const river=start(11,3,ally);
  getCell(river.cells,-3,0).owner='B';
  assert.equal(getCell(power(river).n.cells,-3,1).owner,ally===1?null:'B');
  getCell(river.cells,-3,1).owner='A';
  assert.equal(getCell(power(river).n.cells,-3,1).owner,'A');
  const peak=start(15,2,ally);
  peak.lastMove.A={shapeClass:'SPEAR',cells:[]};
  getCell(peak.cells,0,0).owner='B';
  const echo=power(peak,{classA:'SPEAR'});
  assert.equal(echo.event.boss.count,ally===1?0:2);
  assert.equal(getCell(echo.n.cells,0,0).fortified,ally!==1);
  assert(!power(peak,{classA:'SHIELD'}).event.boss.count);
}
const palace=start(19,3);
const line=[-2,-1,0,1,2].map(q=>({q,r:0}));
const rotated=line.map(({q})=>({q:0,r:q}));
palace.lastMove.A={cells:[...line,{q:3,r:0}],...classifyPentahex(line)};
assert.equal(power(palace,{shapeNameA:classifyPentahex(rotated).shapeName}).event.vpGained.B,1);
palace.vp.A=7;
const broken=power(palace,{classA:'SHIELD',moveA:[...line.slice(1),{q:0,r:1}]});
assert(broken.event.boss.broken);
assert.equal(forecast(broken.n),null);
assert.equal(power(palace,{classA:'SPEAR'}).event.vpGained.B,1);
assert.equal(forecast(createInitialState()),null);

// Resolve the same orders again, exactly as the browser replay does.
const rounds=Number(process.argv[2]||2);
const difficulty=process.argv[3]||'hard';
assert.equal(encounter(0).level,'master');
assert.equal(encounter(0,0,'easy').level,'easy');
assert.equal(encounter(0,0,'normal').level,'tactical');
assert.equal(encounter(3,0,'normal').level,'predictor');
let turns=0;
const stats=[];
for(let id=0;id<20;id++){
  let wins=0, activations=0;
  for(let sample=0;sample<rounds;sample++){
    const cfg={...defaults,...encounter(id,1+sample%2,difficulty),seed:sample,generalA:['akira','tomoe','ren'][sample%3]};
    let s=createInitialState(cfg);
    const rng=createRng(175+sample);
    while(!s.winner){
      const a=botPlan(s,'A','tactical',rng), b=botPlan(s,'B',cfg.level,rng);
      function shift(p,m,n,level){
        const view=visiblePlan(s,p,n);
        const move=botShift(playerView(s,p),p,m,view.other,level,rng,view.otherClass);
        assert(validateMove(s,p,move).valid);
        return move;
      }
      s=resolveTurn(s,shift('A',a,b,'tactical'),shift('B',b,a,cfg.level),
        {A:botOrder(s,'A',a),B:botOrder(s,'B',b)}).nextState;
      assert(!s.cells.some(c=>c.blocked&&c.owner));
      assert(s.turn<=11);
      if(s.history.at(-1).boss?.count)activations++;
      turns++;
    }
    let replay=createInitialState(cfg);
    for(const h of s.history){
      replay=resolveTurn(replay,h.moveA,h.moveB,{A:!!h.skills.A,B:!!h.skills.B}).nextState;
    }
    assert.deepEqual(replay,s);
    wins+=Number(s.winner==='B');
  }
  stats.push({id,wins,activations});
}
console.log('Checked both paths, legacy saves, 5 powers, '+rounds*20+' campaign battles, '+turns+' turns and replays.');
console.log(difficulty,'AI wins',stats.reduce((n,x)=>n+x.wins,0),'of',20*rounds);
if(rounds>2)console.table(stats);
for(const id of [3,7,11,15,19]){
  const messages=[];
  const duel=new Duel({...encounter(id,2),untimed:true},(_,msg)=>messages.push(msg),'predictor');
  duel.start();
  const move=botPlan(duel.state,'A','tactical');
  for(const phase of ['plan','shift'])duel.receive('A',{type:'LOCK',move,phase,turn:1});
  assert.deepEqual(messages.map(m=>m.phase),['plan','shift','reveal']);
  duel.stop();
}
