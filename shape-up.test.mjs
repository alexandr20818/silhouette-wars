import assert from 'node:assert/strict';
import { initial, puzzle, forms } from './puzzles.js';
import { createInitialState, getCell, playerView, resolveTurn, validateMove, previewVoids } from './engine.js';
import {
  botShift, defaults, soloRules, phaseTime, counters, completions, visiblePlan,
  previousDraft, lessonMove, Duel,
} from './match.js';
const solo = extra => createInitialState({ ...defaults, ...soloRules, ...extra });
const hex = (q,r) => ({q,r});
const idle = puzzle('void').rival;
const spear = lessonMove(0);
const rival = spear.map(c => hex(-c.q, -c.r));
const cell = (s,q,r) => getCell(s.cells,q,r);

for (const map of ['valley','pass','river']) {
  const s = solo({map, gentleStart:true});
  assert.equal(s.config.vpToWin, 9);
  for (const p of ['A','B']) {
    assert.equal(s.cells.filter(c => c.owner === p).length, 6);
    assert.equal(s.cells.filter(c => c.owner === p && c.bastion).length, 4);
  }
  assert(validateMove(s,'A',puzzle('counter').answer).valid);
  const untouched=structuredClone(s);
  const counter=botShift(s,'A',spear,rival,'master');
  assert(validateMove(s,'A',counter).valid);
  assert(counter.filter(c=>spear.some(t=>t.q===c.q && t.r===c.r)).length>=4);
  assert.equal(cell(resolveTurn(s,counter,rival).nextState,0,0).owner,'A');
  assert.deepEqual(s,untouched);
  const answers = counters(s,'A',spear,rival,'SPEAR');
  assert(answers.length && answers.every(x => x.cls === 'PINCER' && x.move.some(c => !c.q && !c.r)));
  if (map === 'valley') assert.equal(completions(s,'A',spear.slice(1)).length,12);
  for (const [i,pair] of [[1,[0,0]],[2,[18,6]],[3,[12,4]]]) {
    s.turn = i;
    assert.deepEqual(['plan','shift'].map(k => phaseTime(s,k)),pair);
  }
}
assert.deepEqual(counters(createInitialState(defaults),'A',spear,rival,'SPEAR'),[]);
const tied = resolveTurn(solo(),spear,rival).nextState;
assert.equal(tied.history[0].clashes[0].winner,'CRATER');
assert.equal(previousDraft(tied,'A').length,4);
assert.equal(tied.lastMove.A.cells.length,5);
for (const {id} of forms) {
  const x = puzzle(id);
  const d = new Duel({trial:id},(p,m) => {
    if (m.phase === 'plan') assert.deepEqual(m.own,x.fixed);
  },'easy');
  d.start();
  d.receive('A',{phase:'plan',turn:1,type:'LOCK',move:lessonMove(1)});
  assert.equal(d.phase,'plan');
  d.receive('A',{phase:'plan',turn:1,type:'LOCK',move:x.answer});
  assert.equal(d.state.winner,'A');
  assert.deepEqual(d.state.vp,{A:2,B:0});
  d.stop();
}
const fog = solo({fog:true});
for (const [q,r] of [[0,2],[0,1],[2,-5]]) cell(fog,q,r).owner='A';
fog.art.B.xp.SPEAR=2;
const six = [hex(1,-4),hex(1,-3),hex(1,-2),hex(0,-1),hex(0,0),hex(1,-1)];
assert(validateMove(fog,'B',six).valid);
const {other,otherClass} = visiblePlan(fog,'A',six);
assert.equal(other.length,5);
assert.equal(otherClass,null);
assert.equal(botShift(playerView(fog,'A'),'A',spear,other,'master',()=>.9,otherClass),spear);
assert.equal(botShift(playerView(fog,'A'),'A',spear,other,'tactical',()=>.9,otherClass),spear);
assert.equal(botShift(playerView(fog,'A'),'A',spear,other,'tactical',()=>.9),spear);
const voidState = initial({...defaults,trial:'void',enableSupplyCutoff:false});
const before = structuredClone(voidState);
assert.deepEqual(previewVoids(voidState,'A',puzzle('void').answer),[cell(voidState,0,0)]);
assert.deepEqual(voidState,before);
const ready = () => {
  const s = solo({enableSupplyCutoff:false});
  s.art.A.xp = {SPEAR:2, SHIELD:2, PINCER:2};
  return s;
};
const dragon = ready();
cell(dragon,0,-2).owner='B';
const tip = spear.concat(hex(0,-1));
assert.equal(cell(resolveTurn(dragon,tip,idle).nextState,0,-2).owner,'A');
dragon.config.spiritPowers = false;
assert.equal(cell(resolveTurn(dragon,tip,idle).nextState,0,-2).owner,'B');
const turtle = resolveTurn(ready(),puzzle('form1').answer.concat(hex(0,-1)),idle).nextState;
assert.equal(cell(turtle,0,-1).shell,true);
const home = idle.map(c => hex(-c.q,-c.r));
const hit = [hex(0,-1),hex(0,-2),hex(1,-3),hex(1,-4),hex(1,-5)];
assert(validateMove(turtle,'B',hit).valid);
const defended = resolveTurn(turtle,home,hit).nextState;
assert.equal(cell(defended,0,-1).owner,'A');
assert(!cell(defended,0,-1).shell);
assert.equal(cell(resolveTurn(defended,home,hit).nextState,0,-1).owner,'B');
const scorpion = ready();
const claw = puzzle('form2').answer.concat(hex(-1,-1));
const clasp = resolveTurn(scorpion,claw,idle);
assert.equal(clasp.events.passives.envelop.A.length,1);
assert(clasp.nextState.art.A.used.PINCER);
scorpion.config.spiritPowers = false;
assert.equal(resolveTurn(scorpion,claw,idle).events.passives.envelop.A.length,0);
console.log('SHAPE UP · openings, hints, recall, timers, fixed trials, fog, void preview and all three spirits OK');
