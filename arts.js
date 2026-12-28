import { HEX_DIRS, hexDistance, classifyPentahex, FREE_PENTAHEXES } from './classifier.js';
const sides = ['A', 'B'];
const key = (c) => c.q + ',' + c.r;
const home = (c) => Math.abs(c.r) === 5 && Math.abs(c.q) > 0 && Math.abs(c.q) < 5;
const adjacent = (cells, c) => cells.filter((n) => hexDistance(c, n) === 1);
const same = (a, b) => a.q === b.q && a.r === b.r;
export const shared = (a, b) => a.filter((c) => b.some((t) => same(c, t))).length;
export function newArt() {
  return { seals: 0, xp: { SPEAR: 0, SHIELD: 0, PINCER: 0 }, used: {}, pockets: [] };
}
export function objective(s) {
  const pool = FREE_PENTAHEXES.filter((f) => f.shapeClass === ['SPEAR', 'SHIELD', 'PINCER'][(s.turn - 1) % 3]);
  return pool[((s.config.seed || 0) + Math.floor((s.turn - 1) / 3)) % pool.length];
}
export function weather(s, t = s.turn) {
  if (!s.config.shifting) return '';
  return { 4: s.config.map === 'river' ? 'ebb' : 'quake', 7: 'flood', 9: 'eclipse', 10: 'fall' }[t] || '';
}
export function affected(c, event) {
  if (home(c) || c.point) return false;
  if (event === 'quake')
    return [
      [1, -2],
      [-1, 2],
      [-3, 1],
      [3, -1],
    ].some(([x, y]) => c.q === x && c.r === y);
  if (event === 'ebb') return c.terrain === 'river';
  if (event === 'flood') return !c.r && [1, 2, 4].includes(Math.abs(c.q));
  if (event === 'fall') return Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.r + c.q)) === 5;
  return false;
}
export function reshape(s) {
  const event = weather(s);
  s.eclipse = event === 'eclipse';
  if (!event) return;
  for (const c of s.cells)
    if (affected(c, event)) {
      c.terrain = { quake: 'mountain', ebb: null, flood: 'river', fall: 'ruin' }[event];
      c.blocked = !!c.terrain;
      if (c.blocked)
        Object.assign(c, {
          owner: null,
          fortified: false,
          crater: false,
          isolatedTurns: 0,
          shell: false,
          gold: false,
          lantern: 0,
        });
    }
}
export function canEvolve(s, p, move) {
  const cl = classifyPentahex(move.slice(0, 5)).shapeClass;
  return !!(s.config.arts && cl && s.art[p].xp[cl] >= 2 && !s.art[p].used[cl]);
}
// Resolve repairs off one shared snapshot so neither side wins by iteration order.
export function repair(s, next, e) {
  const board = next.cells,
    claims = new Map();
  for (const c of board) {
    const before = s.cells[c.idx];
    c.gold = !c.crater && (before.crater || before.gold) && !c.owner;
    c.lantern = Math.max(0, (before.lantern || 0) - 1);
    if (!before.gold || !c.owner || !e['move' + c.owner].some((x) => same(x, c))) continue;
    const p = c.owner,
      cls = e['class' + p];
    e.art[p].push('gold');
    if (cls === 'SHIELD') {
      c.fortified = true;
      if (home(c) && (p === 'A') === c.r > 0) c.bastion = true;
      continue;
    }
    const options = adjacent(board, c).filter((n) => !n.blocked && !n.crater && !home(n) && !n.owner);
    options.sort((a, b) => (p === 'A' ? 1 : -1) * (a.r - b.r || a.q - b.q));
    if (options.length) {
      const n = options[0];
      if (cls === 'SPEAR' && !n.point) {
        const beyond = board.find((x) => x.q === 2 * n.q - c.q && x.r === 2 * n.r - c.r);
        if (beyond?.blocked && !beyond.barrier && beyond.terrain !== 'ruin') {
          beyond.blocked = false;
          beyond.terrain = 'bridge';
        }
      }
      const a = claims.get(n) || new Set();
      a.add(p);
      claims.set(n, a);
    }
  }
  for (const [cell, a] of claims)
    if (a.size === 1) {
      cell.owner = [...a][0];
      cell.gold = false;
    }
}
// Connected neutral spaces must be enclosed on every edge, including the board rim.
export function finishArts(s, next, e) {
  const board = next.cells;
  for (const p of sides) {
    const a = next.art[p],
      move = e['move' + p],
      cls = e['class' + p],
      prev = s.lastMove[p];
    const held = board.filter((c) => c.owner === p && move.some((n) => same(c, n)));
    const live = prev && shared(move.slice(0, 5), prev.cells.slice(0, 5)) === 4 && prev.shapeClass !== cls;
    const earned = e.art[p];
    if (move.length === 6) a.used[cls] = true;
    if (held.length >= 4) a.xp[cls] = Math.min(2, a.xp[cls] + 1);
    if (live) {
      earned.push('living');
      for (const c of held) if (!c.isolatedTurns) c.fortified = true;
    }
    if (e['shapeName' + p] === objective(s).code && held.length >= 5) earned.push('pattern');
    if (e.enemyHits[p] >= 3) earned.push('raid');
    if (e.clashWinner === p) earned.push('clash');
    if (e.combo[p]) earned.push('combo');
    if (e.passives.envelop[p].some((n) => board.find((c) => same(c, n))?.point)) earned.push('encircle');
    if (move.every((c) => move.some((n) => n.r === c.r && n.q === -c.q - c.r))) earned.push('mirror');
    if (s.config.generals && !next.spent[p]) a.seals = Math.min(3, a.seals + new Set(earned).size);
    if (e.skills[p]) a.seals = 0;
    const seen = new Set();
    for (const first of board) {
      if (first.owner || first.blocked || first.crater || seen.has(first)) continue;
      const queue = [first],
        rim = new Set();
      let sealed = true;
      seen.add(first);
      for (const c of queue) {
        const ns = adjacent(board, c);
        if (ns.length < 6) sealed = false;
        for (const n of ns) {
          if (n.owner === p) {
            rim.add(n);
            continue;
          }
          if (n.owner || n.blocked || n.crater) {
            sealed = false;
            continue;
          }
          if (!seen.has(n)) {
            seen.add(n);
            queue.push(n);
          }
        }
      }
      if (!sealed) continue;
      const id = queue
        .map((c) => c.idx)
        .sort((a, b) => a - b)
        .join(',');
      if (a.pockets.includes(id)) continue;
      a.pockets.push(id);
      const line = ['q', 'r', 's'].some((k) =>
        queue.every((c) => (k === 's' ? c.q + c.r : c[k]) === (k === 's' ? first.q + first.r : first[k])),
      );
      if (queue.length === 1) {
        e.vpGained[p]++;
        earned.push('ma');
      } else if (line) {
        for (const c of queue) {
          c.owner = p;
          c.gold = false;
        }
        earned.push('lane');
      } else if (queue.length === 3 && queue.every((c) => adjacent(queue, c).length === 2)) {
        for (const c of rim) if (!c.isolatedTurns) c.fortified = true;
        earned.push('triangle');
      } else {
        first.lantern = 2;
        first.owner = p;
        first.gold = false;
        earned.push('lantern');
      }
    }
  }
  for (const c of board) if (c.lantern && c.owner) e.vpGained[c.owner]++;
}
