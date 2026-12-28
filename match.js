import {
  createInitialState,
  validateMove,
  playerView,
  getOpponent,
  getCell,
  getHomeBaseOwner,
  hexDistance,
  resolveTurn,
  autoCompleteMove,
} from './engine.js';
import { CLASS_META, classifyPentahex } from './classifier.js';
import { chooseBotMove, botOrder, outcomeScore } from './bot.js';
import { canEvolve, shared } from './arts.js';
import { initial, puzzle, outcome } from './puzzles.js';
import { lessons } from './missions.js';

const sides = ['A', 'B'];
export const defaults = { arts: true, spiritPowers: true, shifting: true, vpToWin: 12, turnTimerSec: 12, seed: 0 };
export const soloRules = { forwardStart: true, vpToWin: 9 };
export function phaseTime(s, phase) {
  const { untimed, gentleStart, blitz, turnTimerSec } = s.config;
  if (untimed || (gentleStart && s.turn === 1)) return 0;
  if (gentleStart && s.turn === 2) return phase === 'plan' ? 18 : 6;
  return phase === 'plan' ? turnTimerSec : blitz ? 3 : 4;
}
const coords = ({ q, r }) => ({ q, r });
export const lessonMove = (i) => lessons[i].cells.map(([q, r]) => ({ q, r }));
export function shiftOK(original, m) {
  return (
    m.length === original.length &&
    shared(m, original) >= original.length - 1 &&
    (m.length === 5 || m.reduce((n, c, i) => n + Number(c.r !== original[i].r || c.q !== original[i].q), 0) <= 1)
  );
}
function options(s, p, base) {
  return s.cells
    .filter((c) => !c.blocked && !c.crater && base.some((x) => hexDistance(c, x) === 1) && !shared(base, [c]))
    .map((c) => [...base, coords(c)])
    .filter((m) => validateMove(s, p, m).valid);
}
export function botPlan(s, p, level, rng = Math.random) {
  const m = chooseBotMove(s, p, level, rng);
  if (!canEvolve(s, p, m)) return m;
  const score = (c) =>
    (getHomeBaseOwner(c.q, c.r) === getOpponent(p) ? 20 : 0) + (c.point?.vp || 0) * 6 + (c.owner === p ? 0 : 3);
  const v = playerView(s, p);
  return (
    options(v, p, m).sort(
      (a, b) => score(getCell(v.cells, b[5].q, b[5].r)) - score(getCell(v.cells, a[5].q, a[5].r)),
    )[0] || m
  );
}
export function visiblePlan(s, p, m) {
  const { cells } = playerView(s, p);
  const seen = c => !getCell(cells, c.q, c.r).hidden;
  const core = m.slice(0, 5);
  return {
    other: m.filter(seen),
    otherClass: core.every(seen) ? classifyPentahex(core).shapeClass : null,
  };
}
export function botShift(s, p, m, other, level, rng = Math.random,
    enemy = classifyPentahex(other.slice(0, 5)).shapeClass) {
  const line = move => move?.length === 5 && move.every(c => !c.r && Math.abs(c.q) <= 2);
  const repeat = s.config.blitz && line(other) && line(s.lastMove[getOpponent(p)]?.cells);
  const boss=p==='B' && s.config.encounter%4===3;
  // The bot locks its shift before the human edits. Only simulate complete
  // public plans. With partial visibility, use the visible class counter below.
  if (level==='master' && !s.cells.some(c=>c.hidden) && validateMove(s,getOpponent(p),other).valid) {
    const order=botOrder(s,p,m);
    let best=m, score=outcomeScore(s,p,m,other,order);
    for(let i=0;i<5;i++){
      const base=m.slice(0,5).filter((_,j)=>j!==i);
      for(const n of options(s,p,base)){
        if(shared(m,[n.at(-1)])) continue;
        const next=m.slice();
        next[i]=n.at(-1);
        if(!validateMove(s,p,next).valid) continue;
        const value=outcomeScore(s,p,next,other,order);
        if(value>score){score=value;best=next}
      }
    }
    return best;
  }
  const skip = level==='master' ? 0 : boss ? (level==='tactical' ? .34 : .08) : level === 'tactical' ? (repeat ? 0.25 : 0.45) : 0.16;
  if (level === 'easy' || !shared(m, other) || !CLASS_META[enemy] || rng() < skip) return m;
  const cls = x => classifyPentahex(x.slice(0, 5)).shapeClass,
    target = CLASS_META[enemy].losesTo;
  if (cls(m) === target) return m;
  const candidates = [];
  for (let i = 0; i < 5; i++) {
    const base = m.slice(0, 5).filter((_, j) => j !== i);
    for (const n of options(s, p, base)) {
      if (cls(n) !== target) continue;
      const final = m.slice();
      final[i] = n.at(-1);
      if (!validateMove(s, p, final).valid || !shared(final, other)) continue;
      const score =
        shared(final, other) * 3 +
        final.reduce(
          (a, c) =>
            a +
            (getCell(s.cells, c.q, c.r).point?.vp || 0) * 5 +
            (getHomeBaseOwner(c.q, c.r) === getOpponent(p) ? 6 : 0),
          0,
        );
      candidates.push({ move: final, score });
    }
  }
  return candidates.sort((a, b) => b.score - a.score)[0]?.move || m;
}

export class Duel {
  constructor(config, send, ai = null) {
    this.task = puzzle(config.trial, config.mirror);
    this.state = initial({
      ...defaults,
      ...config,
      ...(this.task
        ? {
            maxTurns: 1,
            suddenDeathTurn: 1,
            untimed: true,
            shifting: false,
            generals: false,
            combos: false,
            enableSupplyCutoff: false,
            lesson: !!config.lesson,
          }
        : {}),
    });
    this.send = send;
    this.ai = ai;
    this.lesson = config.lesson;
  }
  start() {
    if (this.task?.start.length && !this.lesson) {
      this.orders = {};
      this.plans = { A: this.task.start, B: this.task.rival };
      this.begin('shift');
    } else this.begin('plan');
  }
  stop() {
    clearTimeout(this.timer);
    this.phase = 'closed';
  }
  begin(phase) {
    const s = this.state;
    this.phase = phase;
    this.locks = {};
    this.partial = {};
    if (phase === 'plan') {
      this.orders = {};
      this.plans = {};
    }
    if (this.ai) {
      if (this.task) this.locks.B = this.task.rival;
      else if (this.lesson)
        this.locks.B = [
          { q: 1, r: -5 },
          { q: 2, r: -5 },
          { q: 3, r: -5 },
          { q: 2, r: -4 },
          { q: 1, r: -4 },
        ];
      else if (phase === 'plan') {
        this.locks.B = botPlan(s, 'B', this.ai);
        this.orders.B = botOrder(s, 'B', this.locks.B);
      } else {
        const { other, otherClass } = visiblePlan(s, 'B', this.plans.A);
        this.locks.B = botShift(playerView(s, 'B'), 'B', this.plans.B, other, this.ai, Math.random, otherClass);
      }
    }
    const time = phaseTime(s, phase);
    if (time) this.timer = setTimeout(() => this.finishPhase(), time * 1000);
    for (const p of sides) {
      if (this.ai && p === 'B') continue;
      const m = this.task && (!this.lesson || phase === 'shift') ? this.task.rival : this.plans[getOpponent(p)];
      this.send(p, {
        type: 'PHASE',
        phase,
        side: p,
        state: playerView(s, p),
        time,
        own: this.plans[p] || this.task?.fixed || [],
        ...visiblePlan(s, p, m || []),
      });
    }
  }
  receive(p, msg) {
    const { move, phase, turn, type, skill } = msg || {};
    const s = this.state;
    if (
      !['plan', 'shift'].includes(this.phase) ||
      phase !== this.phase ||
      s.turn !== turn ||
      this.locks[p] ||
      !Array.isArray(move) ||
      move.length > 6 ||
      !move.every(
        (c) => c && Number.isInteger(c.q) && Number.isInteger(c.r) && Math.abs(c.q) <= 5 && Math.abs(c.r) <= 5,
      )
    )
      return;
    const m = move.map(coords);
    if (this.task?.fixed.length && shared(this.task.fixed, m) !== this.task.fixed.length) return;
    if (phase === 'shift' && !shiftOK(this.plans[p], m)) return;
    const valid = validateMove(s, p, m).valid;
    if (phase === 'shift' && !valid) return;
    if (type === 'DRAFT') {
      this.partial[p] = m;
      this.orders[p] = skill === true;
      return;
    }
    if (type !== 'LOCK' || !valid) return;
    this.locks[p] = m;
    this.orders[p] = skill === true;
    if (this.locks.A && this.locks.B) this.finishPhase();
  }
  finishPhase() {
    clearTimeout(this.timer);
    const s = this.state;
    for (const p of sides) {
      const m = this.partial[p] || [];
      this.locks[p] ??=
        this.phase === 'shift' ? this.plans[p] : validateMove(s, p, m).valid ? m : autoCompleteMove(s, p, m);
    }
    if (this.phase === 'plan' && (!this.task || this.task.start.length)) {
      this.plans = this.locks;
      return this.begin('shift');
    }
    this.state = resolveTurn(s, this.locks.A, this.locks.B, this.orders).nextState;
    const h = this.state.history.at(-1);
    h.shifted = Object.fromEntries(
      sides.map((p) => [p, !!this.plans[p] && shared(this.plans[p], this.locks[p]) < this.plans[p].length]),
    );
    h.traces = {};
    for (const p of sides) if (h.shifted[p]) {
      const from = this.plans[p].find(c => !shared([c], this.locks[p]));
      const to = this.locks[p].find(c => !shared([c], this.plans[p]));
      if (from && to) h.traces[p] = { from, to };
    }
    if (this.task) this.state.winner = outcome(this.state) ? 'A' : 'B';
    this.phase = this.state.winner ? 'end' : 'reveal';
    for (const p of sides)
      if (p === 'A' || !this.ai)
        this.send(p, { type: 'PHASE', phase: this.phase, side: p, state: playerView(this.state, p), time: 0 });
    if (this.phase === 'reveal') this.timer = setTimeout(() => this.start(), 2050);
  }
}

// A legal completion may reconnect two separate parts of a lifted formation.
export function completions(s, p, draft, original = [], lift = -1) {
  if (lift < 0 ? draft.length !== 4 : draft.length !== original.length - 1) return [];
  const out = [];
  for (const c of s.cells) {
    if (c.blocked || c.crater || shared(draft, [c]) || !draft.some(n => hexDistance(n, c) === 1)) continue;
    const move = draft.slice();
    move.splice(lift < 0 ? draft.length : lift, 0, coords(c));
    if (lift >= 0 && !shiftOK(original, move)) continue;
    const result = validateMove(s, p, move);
    if (result.valid) out.push({ c, move, cls: result.classification.shapeClass });
  }
  return out;
}

export function counters(s, p, original, other, enemy) {
  if (!CLASS_META[enemy] || !shared(original, other)) return [];
  const overlap = original.filter(c => shared([c], other));
  const priority = c => getCell(s.cells, c.q, c.r).point?.vp || 0;
  const goal = overlap.sort((a,b) => priority(b) - priority(a))[0];
  return original.flatMap((_, i) =>
    completions(s, p, original.filter((_, j) => i !== j), original, i)
      .filter(x => x.cls === CLASS_META[enemy].losesTo &&
        shared(x.move, priority(goal) ? [goal] : other) && !shared(original, [x.c]))
      .map(x => ({ ...x, lift: i })));
}

export function previousDraft(s, p) {
  return (s.lastMove[p]?.cells || []).slice(0, 5).filter(c => {
    const tile = getCell(s.cells, c.q, c.r);
    return tile && !tile.blocked && !tile.crater;
  }).map(coords);
}
