import { applyBoss } from './campaign.js';
import { newArt, canEvolve, finishArts, repair, reshape } from './arts.js';
/**
 * engine.js — Pure deterministic WEGO core engine for Hexagonal Silhouette Wars.
 * Regular hexagon arena of radius R = 5 (91 hexes, rows r = -5..+5, pointy-top axial coords q, r).
 * Zero DOM / browser / IO dependencies.
 * Every transition is pure: resolveTurn(state, moveA, moveB) -> { nextState, events }
 */

import {
  SHAPE_CLASSES,
  HEX_DIRS,
  hexKey,
  hexDistance,
  classifyPentahex,
  compareClasses,
  isHexConnected,
  ALL_FIXED_PENTAHEXES,
} from './classifier.js';

export const BOARD_RADIUS = 5;

// Precompute all 91 hexes of the R = 5 regular hexagon and O(1) coordinate <-> index lookup
const HEX_LIST = [];
const KEY_TO_INDEX = new Map();

for (let r = -BOARD_RADIUS; r <= BOARD_RADIUS; r++) {
  const qMin = Math.max(-BOARD_RADIUS, -r - BOARD_RADIUS);
  const qMax = Math.min(BOARD_RADIUS, -r + BOARD_RADIUS);
  for (let q = qMin; q <= qMax; q++) {
    const idx = HEX_LIST.length;
    const coord = Object.freeze({ q, r, s: -q - r, idx });
    HEX_LIST.push(coord);
    KEY_TO_INDEX.set(hexKey(q, r), idx);
  }
}

export const BOARD_HEXES = Object.freeze(HEX_LIST);
export const BOARD_CELL_COUNT = HEX_LIST.length; // 91

// The two groups are related by a half turn.
export const HOME_BASES = Object.freeze({
  A: Object.freeze([
    { q: -4, r: 5 },
    { q: -3, r: 5 },
    { q: -2, r: 5 },
    { q: -1, r: 5 },
  ]),
  B: Object.freeze([
    { q: 1, r: -5 },
    { q: 2, r: -5 },
    { q: 3, r: -5 },
    { q: 4, r: -5 },
  ]),
});

// Starting control points in the valley.
export const CONTROL_POINTS = Object.freeze([
  { q: 0, r: 0, type: 'CROWN', vp: 2, label: '★+2' },
  { q: -3, r: 0, type: 'BEACON', vp: 1, label: '◆+1' },
  { q: 3, r: 0, type: 'BEACON', vp: 1, label: '◆+1' },
]);

export const MAPS = {
  blitz: { name: 'Blitz', points: CONTROL_POINTS.map((cp) => ({ ...cp, q: cp.q ? Math.sign(cp.q) * 2 : 0 })) },
  peak: { name: 'Облачный пик', points: CONTROL_POINTS.map((c,i)=>i?{...c,r:i===1?1:-1}:c) },
  palace: { name: 'Бумажная столица', points: CONTROL_POINTS },
  valley: { name: 'Долина', detail: 'Открытый центр и два маяка на одной линии.', points: CONTROL_POINTS },
  pass: {
    name: 'Перевал',
    detail: 'Горы прикрывают подступы к короне. Маяки смещены к флангам.',
    points: CONTROL_POINTS.map((cp, i) => (i ? { ...cp, q: i === 1 ? -4 : 4, r: i === 1 ? 2 : -2 } : cp)),
  },
  river: {
    name: 'Три моста',
    detail: 'Реку можно пересечь только по трём мостам. Маяки стоят на разных берегах.',
    points: CONTROL_POINTS.map((cp, i) => (i ? { ...cp, r: i === 1 ? -1 : 1 } : cp)),
  },
};

export const GENERALS = {
  akira: {
    name: 'Акира',
    skill: 'Штурм',
    detail: 'Игнорирует броню и защиту бастионов в этом ходу. Не отменяет исход столкновения.',
  },
  tomoe: {
    name: 'Томоэ',
    skill: 'Оплот',
    detail: 'Укрепляет все удержанные клетки фигуры и восстанавливает защиту своей базы.',
  },
  ren: {
    name: 'Рэн',
    skill: 'Дань',
    detail: 'Даёт по дополнительному очку за каждую точку под вашим контролем в конце хода.',
  },
};

function terrainAt(map, q, r) {
  if (map === 'peak' && ['-3,2','-2,1','-1,-1','3,-2','2,-1','1,1','0,3','0,-3'].includes(hexKey(q,r))) return 'mountain';
  if (map === 'palace' && Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))===2 &&
      !['2,0','-2,0','-1,2','1,-2'].includes(hexKey(q,r))) return 'mountain';
  if (map === 'river' && !r) return [0, 3, -3].includes(q) ? 'bridge' : 'river';
  if (map === 'pass' && ['-2,1', '2,-1', '-1,-1', '1,1', '2,2', '-2,-2', '3,-3', '-3,3'].includes(hexKey(q, r)))
    return 'mountain';
  return null;
}

export const DEFAULT_CONFIG = Object.freeze({
  map: 'valley',
  fog: false,
  combos: true,
  siege: true,
  generals: true,
  generalA: 'akira',
  generalB: 'tomoe',
  turnTimerSec: 12,
  vpToWin: 12,
  maxTurns: 10,
  suddenDeathTurn: 11,
  enableSupplyCutoff: true,
  enableClassPassives: true,
  fortifyBlocksNonSpear: true,
  homeBaseBastion: true,
});

export function inBounds(q, r) {
  return KEY_TO_INDEX.has(hexKey(q, r));
}

export function hexIndex(q, r) {
  const idx = KEY_TO_INDEX.get(hexKey(q, r));
  return idx === undefined ? -1 : idx;
}

export function getCell(cells, q, r) {
  const idx = hexIndex(q, r);
  return idx === -1 ? null : cells[idx];
}

export function getOpponent(player) {
  return player === 'A' ? 'B' : 'A';
}

export function getControlPoint(q, r, map = 'valley') {
  for (const cp of MAPS[map].points) {
    if (cp.q === q && cp.r === r) return cp;
  }
  return null;
}

export function getHomeBaseOwner(q, r) {
  if (r === 5 && q >= -4 && q <= -1) return 'A';
  if (r === -5 && q >= 1 && q <= 4) return 'B';
  return null;
}

/**
 * Horizontal visual coordinate xPos = q + r / 2 (symmetric around 0).
 */
export function hexVisualX(q, r) {
  return q + r * 0.5;
}

/**
 * Forward progress metric (100% symmetric between A and B).
 */
export function forwardProgress(player, r) {
  return player === 'A' ? BOARD_RADIUS - r : BOARD_RADIUS + r;
}

/**
 * 180°-symmetric horizontal tie-breaker: (q, r) for A corresponds identically to (-q, -r) for B.
 */
export function symmetricHorizontalOrder(player, q, r) {
  const vx = hexVisualX(q, r);
  return player === 'A' ? vx : -vx;
}

/**
 * Deterministic mulberry32 PRNG.
 */
export function createRng(seed = 1337) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create fresh initial game state on the 91-hex board.
 */
export function createInitialState(configOverrides = {}) {
  const config = { ...DEFAULT_CONFIG, ...configOverrides };
  if (config.blitz)
    Object.assign(config, {
      map: 'blitz',
      arts: false,
      shifting: false,
      fog: false,
      combos: false,
      generals: false,
      siege: false,
      homeBaseBastion: false,
      enableSupplyCutoff: false,
      turnTimerSec: 8,
      maxTurns: 5,
      suddenDeathTurn: 5,
      vpToWin: 99,
    });
  if (!Object.hasOwn(MAPS, config.map)) config.map = 'valley';
  for (const key of ['generalA', 'generalB']) {
    if (!Object.hasOwn(GENERALS, config[key])) config[key] = DEFAULT_CONFIG[key];
  }
  const cells = BOARD_HEXES.map(({ q, r, idx }) => {
    const home = config.blitz ? (r === 3 ? 'A' : r === -3 ? 'B' : null) : getHomeBaseOwner(q, r);
    const outside = config.blitz && Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > 3;
    const terrain = outside ? 'outside' : terrainAt(config.map, q, r);
    return {
      terrain,
      ...(config.blitz ? { start: outside ? null : home } : {}),
      blocked: terrain === 'outside' || terrain === 'mountain' || terrain === 'river',
      point: getControlPoint(q, r, config.map),
      q,
      r,
      idx,
      owner: outside ? null : home, // 'A' | 'B' | null
      fortified: false,
      bastion: Boolean(home && config.homeBaseBastion),
      crater: false,
      isolatedTurns: 0,
    };
  });

  if (config.forwardStart && !config.blitz) {
    for (const sign of [1, -1]) {
      for (const [q, r] of [[-2, 4], [-1, 3]]) {
        const c = getCell(cells, q * sign, r * sign);
        if (!c.blocked) c.owner = sign === 1 ? 'A' : 'B';
      }
    }
  }
  return {
    turn: 1,
    phase: 'PLANNING', // 'PLANNING' | 'FINISHED'
    config,
    cells, // flat 91-element array indexed by BOARD_HEXES / hexIndex(q, r)
    vp: { A: 0, B: 0 },
    lastMove: { A: null, B: null }, // { cells: [{q,r}], shapeClass, shapeName }
    history: [],
    art: { A: { ...newArt(), seals: config.encounter%4===3 && config.ally===2 ? 1 : 0 }, B: newArt() },
    eclipse: false,
    spent: { A: false, B: false },
    chain: { A: [], B: [] },
    winner: null,
    winReason: null,
  };
}

export function cloneCells(cells) {
  return cells.map((c) => ({ ...c }));
}

export function cloneState(state) {
  return {
    turn: state.turn,
    phase: state.phase,
    config: { ...state.config },
    cells: cloneCells(state.cells),
    vp: { A: state.vp.A, B: state.vp.B },
    lastMove: {
      A: state.lastMove.A
        ? { ...state.lastMove.A, cells: state.lastMove.A.cells.map((c) => ({ q: c.q, r: c.r })) }
        : null,
      B: state.lastMove.B
        ? { ...state.lastMove.B, cells: state.lastMove.B.cells.map((c) => ({ q: c.q, r: c.r })) }
        : null,
    },
    history: state.history.slice(),
    art: structuredClone(state.art),
    eclipse: state.eclipse,
    spent: { ...state.spent },
    chain: { A: [...state.chain.A], B: [...state.chain.B] },
    winner: state.winner,
    winReason: state.winReason,
  };
}

export function countOwnedTiles(cells, player) {
  let count = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i].owner === player) count++;
  }
  return count;
}

/**
 * Checks whether at least one hex in `move` overlaps or shares a hex edge with territory owned by `player`.
 */
export function satisfiesAnchorRule(boardCells, player, move) {
  let playerHasAny = false;
  for (let i = 0; i < boardCells.length; i++) {
    if (boardCells[i].owner === player) {
      playerHasAny = true;
      break;
    }
  }

  for (const c of move) {
    const cell = getCell(boardCells, c.q, c.r);
    if (!cell) continue;
    if (playerHasAny) {
      if (cell.owner === player) return true;
      for (const [dq, dr] of HEX_DIRS) {
        const nb = getCell(boardCells, c.q + dq, c.r + dr);
        if (nb && nb.owner === player) return true;
      }
    } else {
      if ((cell.start || getHomeBaseOwner(c.q, c.r)) === player) return true;
    }
  }
  return false;
}

/**
 * Strict validation of a 5-hex move for `player` on `state`.
 */
export function validateMove(state, player, move) {
  if (!Array.isArray(move) || (move.length !== 5 && !(move.length === 6 && state.config.arts))) {
    return { valid: false, reason: 'NEED_5_CELLS', message: 'Select exactly 5 hexes.' };
  }
  const seen = new Set();
  for (const c of move) {
    if (!c || !Number.isInteger(c.q) || !Number.isInteger(c.r) || !inBounds(c.q, c.r)) {
      return { valid: false, reason: 'OUT_OF_BOUNDS', message: 'Hex out of bounds.' };
    }
    const k = hexKey(c.q, c.r);
    if (seen.has(k)) {
      return { valid: false, reason: 'DUPLICATE_CELL', message: 'Duplicate hex in selection.' };
    }
    seen.add(k);
    if (getCell(state.cells, c.q, c.r).blocked)
      return { valid: false, reason: 'BLOCKED', message: 'Непроходимая местность.' };
    if (getCell(state.cells, c.q, c.r).crater) {
      return { valid: false, reason: 'ON_CRATER', message: 'Cannot place on a CRATER.' };
    }
  }
  if (!isHexConnected(move)) {
    return { valid: false, reason: 'NOT_CONNECTED', message: 'All 5 hexes must be connected.' };
  }
  if (!satisfiesAnchorRule(state.cells, player, move)) {
    return {
      valid: false,
      reason: 'NOT_ANCHORED',
      message: 'At least 1 hex must touch or overlap your territory.',
    };
  }
  if (
    move.length === 6 &&
    (!canEvolve(state, player, move) || !satisfiesAnchorRule(state.cells, player, move.slice(0, 5)))
  )
    return { valid: false, reason: 'EVOLUTION' };
  const cls = classifyPentahex(move.slice(0, 5));
  return {
    valid: true,
    reason: null,
    message: 'Valid hex silhouette.',
    classification: cls,
  };
}

/**
 * Deterministic auto-completion when turn timer expires with < 5 hexes.
 * Guarantees a valid 5-hex anchored connected pentahex so a match NEVER hangs.
 */
export function autoCompleteMove(state, player, partialCells = []) {
  const board = state.cells;

  const cleaned = [];
  const seen = new Set();
  for (const c of partialCells || []) {
    if (!c || !Number.isInteger(c.q) || !Number.isInteger(c.r)) continue;
    const cell = getCell(board, c.q, c.r);
    if (!cell || cell.crater || cell.blocked) continue;
    const k = hexKey(c.q, c.r);
    if (seen.has(k)) continue;
    seen.add(k);
    cleaned.push({ q: c.q, r: c.r });
  }

  if (cleaned.length === 5 && validateMove(state, player, cleaned).valid) {
    return cleaned;
  }

  // Pick largest / anchored connected component from partial selection
  let seed = [];
  if (cleaned.length > 0 && cleaned.length < 5) {
    const map = new Map(cleaned.map((c) => [hexKey(c.q, c.r), c]));
    const visited = new Set();
    const components = [];
    for (const c of cleaned) {
      const k = hexKey(c.q, c.r);
      if (visited.has(k)) continue;
      const comp = [];
      const q = [c];
      visited.add(k);
      while (q.length > 0) {
        const cur = q.shift();
        comp.push(cur);
        for (const [dq, dr] of HEX_DIRS) {
          const nk = hexKey(cur.q + dq, cur.r + dr);
          if (map.has(nk) && !visited.has(nk)) {
            visited.add(nk);
            q.push(map.get(nk));
          }
        }
      }
      components.push(comp);
    }
    components.sort((a, b) => {
      const aAnc = satisfiesAnchorRule(board, player, a) ? 1 : 0;
      const bAnc = satisfiesAnchorRule(board, player, b) ? 1 : 0;
      if (bAnc !== aAnc) return bAnc - aAnc;
      return b.length - a.length;
    });
    seed = components[0].slice(0, 5);
  }

  const scoreHex = (q, r, needAnchor) => {
    let s = 0;
    const cell = getCell(board, q, r);
    const anchored =
      cell.owner === player ||
      HEX_DIRS.some(([dq, dr]) => {
        const nb = getCell(board, q + dq, r + dr);
        return nb && nb.owner === player;
      });
    if (needAnchor && anchored) s += 100;
    const cp = cell.point;
    if (cp) s += cp.vp * 10;
    if (cell.owner !== player) s += 4;
    s += forwardProgress(player, r) * 1.4;
    s -= Math.abs(hexVisualX(q, r)) * 0.45;
    s -= symmetricHorizontalOrder(player, q, r) * 0.01;
    return s;
  };

  if (seed.length === 0) {
    let best = null;
    let bestScore = -Infinity;
    for (const h of BOARD_HEXES) {
      const cell = board[h.idx];
      if (cell.crater || cell.blocked) continue;
      if (!satisfiesAnchorRule(board, player, [{ q: h.q, r: h.r }])) continue;
      const sc = scoreHex(h.q, h.r, false);
      if (sc > bestScore) {
        bestScore = sc;
        best = { q: h.q, r: h.r };
      }
    }
    if (best) seed = [best];
  }

  if (seed.length > 0) {
    const res = seed.map((c) => ({ q: c.q, r: c.r }));
    const used = new Set(res.map((c) => hexKey(c.q, c.r)));
    while (res.length < 5) {
      const needAnchor = !satisfiesAnchorRule(board, player, res);
      let best = null;
      let bestScore = -Infinity;
      const seenCand = new Set();
      for (const c of res) {
        for (const [dq, dr] of HEX_DIRS) {
          const nq = c.q + dq;
          const nr = c.r + dr;
          const cell = getCell(board, nq, nr);
          if (!cell || cell.crater || cell.blocked) continue;
          const nk = hexKey(nq, nr);
          if (used.has(nk) || seenCand.has(nk)) continue;
          seenCand.add(nk);
          const sc = scoreHex(nq, nr, needAnchor);
          if (sc > bestScore) {
            bestScore = sc;
            best = { q: nq, r: nr };
          }
        }
      }
      if (!best) break;
      res.push(best);
      used.add(hexKey(best.q, best.r));
    }
    if (res.length === 5 && validateMove(state, player, res).valid) {
      return res;
    }
  }

  // Exhaustive fallback across all 186 fixed pentahexes
  for (const shape of ALL_FIXED_PENTAHEXES) {
    for (const anchor of BOARD_HEXES) {
      const placed = shape.cells.map((c) => ({ q: anchor.q + c.q, r: anchor.r + c.r }));
      if (validateMove(state, player, placed).valid) return placed;
    }
  }

  throw new Error(`No valid pentahex placement exists for player ${player}`);
}

/**
 * Count adjacent hexes belonging to `player` on pre-turn board (0..6).
 */
export function countLocalSupport(boardCells, player, q, r) {
  let count = 0;
  for (const [dq, dr] of HEX_DIRS) {
    const nb = getCell(boardCells, q + dq, r + dr);
    if (nb && nb.owner === player) count++;
  }
  return count;
}

/**
 * Determine SPEAR Pierce target hex from post-capture board.
 * Picks an enemy hex (outside the spear itself) adjacent to the frontmost held hex(es) of the spear.
 */
export function findSpearPierceTarget(boardCells, player, moveCells) {
  const opp = getOpponent(player);
  const moveSet = new Set(moveCells.map((c) => hexKey(c.q, c.r)));
  const ownedSpear = moveCells.filter((c) => getCell(boardCells, c.q, c.r)?.owner === player);
  if (ownedSpear.length === 0) return null;

  const ranked = ownedSpear.slice().sort((a, b) => {
    const fpDiff = forwardProgress(player, b.r) - forwardProgress(player, a.r);
    if (fpDiff !== 0) return fpDiff;
    const distA = Math.abs(hexVisualX(a.q, a.r));
    const distB = Math.abs(hexVisualX(b.q, b.r));
    if (distA !== distB) return distA - distB;
    return symmetricHorizontalOrder(player, a.q, a.r) - symmetricHorizontalOrder(player, b.q, b.r);
  });

  const maxFp = forwardProgress(player, ranked[0].r);
  const frontTier = ranked.filter((c) => forwardProgress(player, c.r) === maxFp);

  const candidates = [];
  const seen = new Set();
  for (const src of frontTier) {
    for (const [dq, dr] of HEX_DIRS) {
      const nq = src.q + dq;
      const nr = src.r + dr;
      const k = hexKey(nq, nr);
      if (seen.has(k) || moveSet.has(k)) continue;
      const nb = getCell(boardCells, nq, nr);
      if (nb && nb.owner === opp && !nb.crater) {
        seen.add(k);
        candidates.push({ q: nq, r: nr, from: { q: src.q, r: src.r } });
      }
    }
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const aBase = getHomeBaseOwner(a.q, a.r) === opp ? 1 : 0;
    const bBase = getHomeBaseOwner(b.q, b.r) === opp ? 1 : 0;
    if (bBase !== aBase) return bBase - aBase;
    const aCp = getCell(boardCells, a.q, a.r)?.point?.vp || 0;
    const bCp = getCell(boardCells, b.q, b.r)?.point?.vp || 0;
    if (bCp !== aCp) return bCp - aCp;
    const fpDiff = forwardProgress(player, b.r) - forwardProgress(player, a.r);
    if (fpDiff !== 0) return fpDiff;
    return symmetricHorizontalOrder(player, a.q, a.r) - symmetricHorizontalOrder(player, b.q, b.r);
  });

  return candidates[0];
}

// The dragon points from a neighboring core hex through VI. Only one enemy is hit.
export function dragonTarget(board, player, move) {
  const tip = move[5];
  if (!tip || getCell(board, tip.q, tip.r)?.owner !== player) return null;
  const targets = move.slice(0, 5).filter(c => hexDistance(c, tip) === 1)
    .map(c => getCell(board, 2 * tip.q - c.q, 2 * tip.r - c.r))
    .filter(c => c?.owner === getOpponent(player) && !move.some(x => hexDistance(x, c) === 0));
  const rank = c => (getHomeBaseOwner(c.q, c.r) ? 4 : 0) + (c.point?.vp || 0);
  const hit = targets.sort((a,b) => rank(b) - rank(a) ||
    symmetricHorizontalOrder(player,a.q,a.r) - symmetricHorizontalOrder(player,b.q,b.r) ||
    forwardProgress(player, b.r) - forwardProgress(player, a.r))[0];
  return hit ? { q: hit.q, r: hit.r, from: tip } : null;
}

/**
 * Determine PINCER Envelop targets on the 6-neighbor hex grid.
 * Any neutral or unfortified enemy hex (non-crater) with:
 *   - at least 4 of its 6 hex neighbors owned by `player`, AND
 *   - at least 3 of those neighbors belonging to this turn's PINCER silhouette
 * (captures C/Hook/S/Y pockets standalone, and U/Tripod pockets anchored along friendly territory!).
 */
export function findPincerEnvelopTargets(boardCells, player, moveCells, evolved = false) {
  const moveOwnedSet = new Set();
  for (const c of moveCells) {
    const cell = getCell(boardCells, c.q, c.r);
    if (cell && cell.owner === player) moveOwnedSet.add(hexKey(c.q, c.r));
  }
  if (moveOwnedSet.size < 3) return [];

  const candidates = new Set();
  for (const c of moveCells) {
    if (!moveOwnedSet.has(hexKey(c.q, c.r))) continue;
    for (const [dq, dr] of HEX_DIRS) {
      const nq = c.q + dq;
      const nr = c.r + dr;
      if (inBounds(nq, nr)) candidates.add(hexKey(nq, nr));
    }
  }

  const targets = [], extra = [];
  for (const k of candidates) {
    const [qs, rs] = k.split(',');
    const q = Number(qs);
    const r = Number(rs);
    const cell = getCell(boardCells, q, r);
    if (!cell || cell.crater || cell.blocked) continue;
    if (cell.owner === player) continue;
    if (cell.owner !== null && cell.fortified) continue;

    let ownedNeighbors = 0;
    let silhouetteNeighbors = 0;
    for (const [dq, dr] of HEX_DIRS) {
      const nb = getCell(boardCells, q + dq, r + dr);
      if (nb && nb.owner === player) {
        ownedNeighbors++;
        if (moveOwnedSet.has(hexKey(nb.q, nb.r))) silhouetteNeighbors++;
      }
    }

    if (ownedNeighbors >= 4 && silhouetteNeighbors >= 3) {
      targets.push({ q, r });
    } else if (evolved && moveCells.length === 6 && silhouetteNeighbors >= 3 && moveOwnedSet.has(hexKey(moveCells[5].q, moveCells[5].r)) &&
               hexDistance(cell, moveCells[5]) === 1) {
      extra.push(cell);
    }
  }
  // The scorpion can close one three-sided pocket next to VI.
  const score = c => (c.point?.vp || 0) * 3 + Number(!!c.owner);
  const bonus = extra.sort((a, b) => score(b) - score(a) ||
    forwardProgress(player,b.r) - forwardProgress(player,a.r) ||
    symmetricHorizontalOrder(player,a.q,a.r) - symmetricHorizontalOrder(player,b.q,b.r))[0];
  if (bonus) targets.push({q: bonus.q, r: bonus.r});
  return targets;
}

/**
 * Preview which hexes would activate the class passive during the planning phase.
 */
export function getPassivePreview(state, player, moveCells, shapeClass) {
  if (!state.config.enableClassPassives || !shapeClass || !moveCells || moveCells.length < 3) {
    return { cells: [], summary: '' };
  }
  const opp = getOpponent(player);

  if (shapeClass === SHAPE_CLASSES.SHIELD) {
    return {
      cells: moveCells.map((c) => ({ q: c.q, r: c.r, type: 'FORTIFY' })),
      summary: `Fortify: ${moveCells.length} hexes armored next turn`,
    };
  }

  if (shapeClass === SHAPE_CLASSES.SPEAR) {
    const sim = cloneCells(state.cells);
    let enemyHits = 0;
    for (const c of moveCells) {
      const cell = getCell(sim, c.q, c.r);
      if (!cell) continue;
      if (cell.owner === opp) enemyHits++;
      if (
        state.config.homeBaseBastion &&
        getHomeBaseOwner(c.q, c.r) === opp &&
        cell.owner === opp &&
        cell.bastion
      ) {
        cell.bastion = false;
        cell.fortified = false;
      } else {
        cell.owner = player;
        cell.fortified = false;
      }
    }
    const target = (state.config.spiritPowers && dragonTarget(sim, player, moveCells)) ||
      findSpearPierceTarget(sim, player, moveCells);
    if (target) {
      const readyText =
        enemyHits >= 2
          ? `Pierce READY (${enemyHits} hits) → (${target.q},${target.r})`
          : `Pierce on clash win → (${target.q},${target.r})`;
      return {
        cells: [{ q: target.q, r: target.r, type: 'PIERCE' }],
        summary: readyText,
      };
    }
    return {
      cells: [],
      summary:
        enemyHits >= 2 ? 'Pierce active (no enemy at spear tip)' : 'Pierce: win clash or hit ≥2 enemy hexes',
    };
  }

  if (shapeClass === SHAPE_CLASSES.PINCER) {
    const sim = cloneCells(state.cells);
    for (const c of moveCells) {
      const cell = getCell(sim, c.q, c.r);
      if (!cell) continue;
      if (cell.owner === opp && cell.fortified && state.config.fortifyBlocksNonSpear) {
        cell.fortified = false;
      } else if (
        state.config.homeBaseBastion &&
        getHomeBaseOwner(c.q, c.r) === opp &&
        cell.owner === opp &&
        cell.bastion
      ) {
        cell.bastion = false;
        cell.fortified = false;
      } else {
        cell.owner = player;
        cell.fortified = false;
      }
    }
    const targets = findPincerEnvelopTargets(sim, player, moveCells, state.config.spiritPowers && moveCells.length === 6);
    return {
      cells: targets.map((t) => ({ q: t.q, r: t.r, type: 'ENVELOP' })),
      summary:
        targets.length > 0
          ? `Envelop: auto-captures +${targets.length} pocket hex${targets.length > 1 ? 'es' : ''}`
          : 'Envelop: surround a hex on ≥4/6 sides (≥3 silhouette)',
    };
  }

  return { cells: [], summary: '' };
}

/**
 * Compute 6-neighbor BFS supply connectivity from a player's owned Home Base hexes.
 */
export function computeSuppliedCells(boardCells, player) {
  const supplied = new Set();
  const queue = [];
  for (const base of HOME_BASES[player]) {
    const cell = getCell(boardCells, base.q, base.r);
    if (cell && cell.owner === player) {
      const k = hexKey(base.q, base.r);
      supplied.add(k);
      queue.push(base);
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dq, dr] of HEX_DIRS) {
      const nb = getCell(boardCells, cur.q + dq, cur.r + dr);
      if (nb && nb.owner === player) {
        const nk = hexKey(nb.q, nb.r);
        if (!supplied.has(nk)) {
          supplied.add(nk);
          queue.push({ q: nb.q, r: nb.r });
        }
      }
    }
  }
  return supplied;
}

/**
 * Pure deterministic turn resolution on the hexagonal board.
 * resolveTurn(state, moveA, moveB) -> { nextState, events }
 */
// For local previews only, a known plan or a quiet opponent. Never place a made-up enemy order.
const quiet = Symbol('no opposing formation');
export function previewVoids(state, player, move, other = [], skill = false) {
  if (!state.config.arts || state.config.fog || state.eclipse || !validateMove(state, player, move).valid) return [];
  const foe = other.length ? other : quiet;
  const [a, b] = player === 'A' ? [move, foe] : [foe, move];
  const { nextState } = resolveTurn(state, a, b, { [player]: skill });
  const known = state.art[player].pockets.length;
  return nextState.art[player].pockets.slice(known).filter(id => !id.includes(',')).map(id => state.cells[+id]);
}

export function resolveTurn(state, rawMoveA, rawMoveB, orders = {}) {
  if (state.phase === 'FINISHED') {
    return { nextState: cloneState(state), events: { alreadyFinished: true } };
  }

  const config = state.config;
  const preCells = state.cells;

  const autoA = !validateMove(state, 'A', rawMoveA).valid;
  const autoB = !validateMove(state, 'B', rawMoveB).valid;
  const moveA = rawMoveA === quiet ? [] : autoA ? autoCompleteMove(state, 'A', rawMoveA) : rawMoveA.map((c) => ({ q: c.q, r: c.r }));
  const moveB = rawMoveB === quiet ? [] : autoB ? autoCompleteMove(state, 'B', rawMoveB) : rawMoveB.map((c) => ({ q: c.q, r: c.r }));

  const clsA = classifyPentahex(moveA.slice(0, 5));
  const clsB = classifyPentahex(moveB.slice(0, 5));
  const classA = clsA.shapeClass;
  const classB = clsB.shapeClass;

  const nextState = cloneState(state);
  const board = nextState.cells;

  // Expire previous turn's craters & fortify flags (pre-turn fortify still protects via preCells in step 3)
  for (let i = 0; i < board.length; i++) {
    board[i].crater = false;
    board[i].fortified = false;
    if (board[i].shell) delete board[i].shell;
  }

  // 1. Partition into overlap vs free hexes
  const setA = new Set(moveA.map((c) => hexKey(c.q, c.r)));
  const setB = new Set(moveB.map((c) => hexKey(c.q, c.r)));

  const overlap = [];
  const freeA = [];
  const freeB = [];

  for (const c of moveA) {
    if (setB.has(hexKey(c.q, c.r))) overlap.push(c);
    else freeA.push(c);
  }
  for (const c of moveB) {
    if (!setA.has(hexKey(c.q, c.r))) freeB.push(c);
  }

  const events = {
    turn: state.turn,
    moveA,
    moveB,
    autoCompleted: { A: autoA, B: autoB },
    classA,
    classB,
    shapeNameA: clsA.shapeName,
    shapeNameB: clsB.shapeName,
    overlap: overlap.map((c) => ({ q: c.q, r: c.r })),
    clashWinner: null,
    rpsWinner: compareClasses(classA, classB),
    overlapOutcomes: [],
    cratersCreated: [],
    armorBroken: { A: [], B: [] },
    bastionCracked: { A: [], B: [] },
    enemyHits: { A: 0, B: 0 },
    passives: {
      pierce: { A: [], B: [] },
      fortify: { A: [], B: [] },
      envelop: { A: [], B: [] },
      contestedEnvelop: [],
    },
    supply: {
      isolated: { A: [], B: [] },
      neutralized: { A: [], B: [] },
    },
    vpGained: { A: 0, B: 0 },
    domination: { A: false, B: false },
    vpTotal: { A: state.vp.A, B: state.vp.B },
    tilesTotal: { A: 0, B: 0 },
    winner: null,
    winReason: null,
  };

  events.art = { A: [], B: [] };
  events.skills = { A: null, B: null };
  events.combo = { A: 0, B: 0 };
  events.siege = { A: [], B: [] };
  events.tribute = { A: 0, B: 0 };
  for (const side of ['A', 'B']) {
    if (
      config.generals &&
      orders[side] === true &&
      !state.spent[side] &&
      (!config.arts || state.art[side].seals === 3)
    ) {
      events.skills[side] = config['general' + side];
      nextState.spent[side] = true;
    }
    if (config.combos) {
      const cls = events['class' + side];
      const chain = nextState.chain[side];
      // Retain the longest suffix without duplicates.
      chain.splice(0, chain.indexOf(cls) + 1);
      chain.push(cls);
      if (chain.length === 3) {
        events.combo[side] = config.arts ? 1 : 2;
        chain.length = 0;
      }
    }
  }

  // A formation that arrives with two linked escorts can storm a bastion.
  const storm = { A: new Set(), B: new Set() };
  if (config.arts && config.siege) {
    for (const p of ['A', 'B']) {
      const supplied = computeSuppliedCells(preCells, p);
      const m = events['move' + p];
      if (!m.some((c) => supplied.has(hexKey(c.q, c.r)))) continue;
      for (const h of HOME_BASES[getOpponent(p)]) {
        if (
          m.some((c) => c.q === h.q && c.r === h.r) &&
          m.filter((c) => hexDistance(c, h) === 1 && !getHomeBaseOwner(c.q, c.r)).length >= 2
        )
          storm[p].add(hexIndex(h.q, h.r));
      }
    }
  }
  const captureOrCrack = (q, r, newOwner) => {
    const idx = hexIndex(q, r);
    const cell = board[idx];
    const preCell = preCells[idx];
    const opp = getOpponent(newOwner);

    if (
      events.skills[newOwner] !== 'akira' &&
      !storm[newOwner].has(idx) &&
      config.homeBaseBastion &&
      getHomeBaseOwner(q, r) === opp &&
      preCell.owner === opp &&
      preCell.bastion
    ) {
      cell.owner = opp;
      const wasIntact = cell.bastion;
      cell.bastion = false;
      cell.fortified = false;
      cell.crater = false;
      if (wasIntact) events.bastionCracked[newOwner].push({ q, r });
      return false;
    }

    if (cell.owner !== newOwner) {
      cell.owner = newOwner;
      cell.isolatedTurns = 0;
      cell.bastion = false;
    }
    cell.fortified = false;
    cell.crater = false;
    return true;
  };

  // 2. Resolve overlap hexes
  if (overlap.length > 0) {
    const rps = compareClasses(classA, classB);
    if (rps === 'A' || rps === 'B') {
      events.clashWinner = rps;
      const loser = getOpponent(rps);
      for (const c of overlap) {
        if (getCell(preCells, c.q, c.r).owner === loser) events.enemyHits[rps]++;
        captureOrCrack(c.q, c.r, rps);
        events.overlapOutcomes.push({ q: c.q, r: c.r, winner: rps });
      }
    } else {
      events.clashWinner = 'MIRROR';
      for (const c of overlap) {
        const homeOwner = getHomeBaseOwner(c.q, c.r);
        const preCell = getCell(preCells, c.q, c.r);
        const homeBonusA = config.homeBaseBastion && homeOwner === 'A' && preCell.owner === 'A' ? 2 : 0;
        const homeBonusB = config.homeBaseBastion && homeOwner === 'B' && preCell.owner === 'B' ? 2 : 0;
        const supA = countLocalSupport(preCells, 'A', c.q, c.r) + homeBonusA;
        const supB = countLocalSupport(preCells, 'B', c.q, c.r) + homeBonusB;

        if (supA > supB) {
          if (preCell.owner === 'B') events.enemyHits.A++;
          captureOrCrack(c.q, c.r, 'A');
          events.overlapOutcomes.push({ q: c.q, r: c.r, winner: 'A', supportA: supA, supportB: supB });
        } else if (supB > supA) {
          if (preCell.owner === 'A') events.enemyHits.B++;
          captureOrCrack(c.q, c.r, 'B');
          events.overlapOutcomes.push({ q: c.q, r: c.r, winner: 'B', supportA: supA, supportB: supB });
        } else {
          const cell = getCell(board, c.q, c.r);
          cell.owner = null;
          cell.fortified = false;
          cell.bastion = false;
          cell.isolatedTurns = 0;
          cell.crater = true;
          events.cratersCreated.push({ q: c.q, r: c.r });
          events.overlapOutcomes.push({ q: c.q, r: c.r, winner: 'CRATER', supportA: supA, supportB: supB });
        }
      }
    }
  }

  // 3. Resolve free (uncontested) hexes simultaneously against pre-turn armor
  const resolveFree = (player, shapeClass, freeCells) => {
    const opp = getOpponent(player);
    for (const c of freeCells) {
      const preCell = getCell(preCells, c.q, c.r);
      if (preCell.owner === opp) {
        events.enemyHits[player]++;
        const blockedByArmor =
          events.skills[player] !== 'akira' &&
          config.fortifyBlocksNonSpear &&
          preCell.fortified &&
          (preCell.shell || shapeClass !== SHAPE_CLASSES.SPEAR);
        if (blockedByArmor) {
          const cell = getCell(board, c.q, c.r);
          cell.owner = opp;
          cell.fortified = false;
          events.armorBroken[player].push({ q: c.q, r: c.r });
        } else {
          if (preCell.fortified) events.armorBroken[player].push({ q: c.q, r: c.r });
          captureOrCrack(c.q, c.r, player);
        }
      } else {
        captureOrCrack(c.q, c.r, player);
      }
    }
  };

  resolveFree('A', classA, freeA);
  resolveFree('B', classB, freeB);

  // 4. Class passives (order-independent / A-B symmetric)
  if (config.enableClassPassives) {
    // 4a. SHIELD — Fortify
    const applyShieldFortify = (player, shapeClass, moveCells) => {
      if (shapeClass !== SHAPE_CLASSES.SHIELD) return;
      for (const c of moveCells) {
        const cell = getCell(board, c.q, c.r);
        if (cell.owner === player && !cell.crater) {
          cell.fortified = true;
          if (config.spiritPowers && c === moveCells[5]) cell.shell = true;
          if (config.homeBaseBastion && getHomeBaseOwner(c.q, c.r) === player) {
            cell.bastion = true;
          }
          events.passives.fortify[player].push({ q: c.q, r: c.r });
        }
      }
    };
    applyShieldFortify('A', classA, moveA);
    applyShieldFortify('B', classB, moveB);

    // 4b. Compute SPEAR Pierce & PINCER Envelop simultaneously
    const pierce = (p, cls, m) => {
      if (cls !== SHAPE_CLASSES.SPEAR) return null;
      const target = config.spiritPowers && dragonTarget(board, p, m);
      if (target) return target;
      return events.clashWinner === p || events.enemyHits[p] >= 2 ? findSpearPierceTarget(board, p, m) : null;
    };
    const pierceTargetA = pierce('A', classA, moveA);
    const pierceTargetB = pierce('B', classB, moveB);
    const envelop = (p, cls, m) => cls === SHAPE_CLASSES.PINCER
      ? findPincerEnvelopTargets(board, p, m, config.spiritPowers && m.length === 6) : [];
    const envelopA = envelop('A', classA, moveA);
    const envelopB = envelop('B', classB, moveB);

    if (pierceTargetA) {
      captureOrCrack(pierceTargetA.q, pierceTargetA.r, 'A');
      events.passives.pierce.A.push({ q: pierceTargetA.q, r: pierceTargetA.r, from: pierceTargetA.from });
      events.passives.fortify.B = events.passives.fortify.B.filter(
        (f) => !(f.q === pierceTargetA.q && f.r === pierceTargetA.r),
      );
    }
    if (pierceTargetB) {
      captureOrCrack(pierceTargetB.q, pierceTargetB.r, 'B');
      events.passives.pierce.B.push({ q: pierceTargetB.q, r: pierceTargetB.r, from: pierceTargetB.from });
      events.passives.fortify.A = events.passives.fortify.A.filter(
        (f) => !(f.q === pierceTargetB.q && f.r === pierceTargetB.r),
      );
    }

    const envKeysA = new Set(envelopA.map((t) => hexKey(t.q, t.r)));
    const envKeysB = new Set(envelopB.map((t) => hexKey(t.q, t.r)));

    for (const t of envelopA) {
      if (envKeysB.has(hexKey(t.q, t.r))) {
        events.passives.contestedEnvelop.push({ q: t.q, r: t.r });
        continue;
      }
      captureOrCrack(t.q, t.r, 'A');
      events.passives.envelop.A.push({ q: t.q, r: t.r });
    }
    for (const t of envelopB) {
      if (envKeysA.has(hexKey(t.q, t.r))) continue;
      captureOrCrack(t.q, t.r, 'B');
      events.passives.envelop.B.push({ q: t.q, r: t.r });
    }
  }

  for (const side of ['A', 'B']) {
    if (events.skills[side] !== 'tomoe') continue;
    for (const pos of events['move' + side]) {
      const cell = getCell(board, pos.q, pos.r);
      if (cell.owner === side && !cell.fortified) {
        cell.fortified = true;
        events.passives.fortify[side].push(pos);
      }
    }
    if (config.homeBaseBastion)
      for (const base of HOME_BASES[side]) {
        const cell = getCell(board, base.q, base.r);
        if (cell.owner === side) cell.bastion = true;
      }
  }

  if (config.arts) repair(state, nextState, events);
  // 5. Supply Cut-off (6-neighbor BFS from Home Base)
  if (config.enableSupplyCutoff) {
    for (const player of ['A', 'B']) {
      const supplied = computeSuppliedCells(board, player);
      for (let i = 0; i < board.length; i++) {
        const cell = board[i];
        if (cell.owner !== player) continue;
        if (supplied.has(hexKey(cell.q, cell.r))) {
          cell.isolatedTurns = 0;
        } else {
          cell.fortified = false;
          cell.isolatedTurns += 1;
          if (cell.isolatedTurns >= 2) {
            cell.owner = null;
            cell.isolatedTurns = 0;
            events.supply.neutralized[player].push({ q: cell.q, r: cell.r });
          } else {
            events.supply.isolated[player].push({ q: cell.q, r: cell.r });
          }
        }
      }
    }
  } else {
    for (let i = 0; i < board.length; i++) board[i].isolatedTurns = 0;
  }

  // 6. Score VP & Victory checks
  // Siege cracks a protected bastion but never takes it on the same turn.
  if (config.siege && config.homeBaseBastion)
    for (const side of ['A', 'B']) {
      const supplied = computeSuppliedCells(board, side);
      for (const base of HOME_BASES[getOpponent(side)]) {
        const cell = getCell(board, base.q, base.r);
        if (!cell.bastion || cell.owner !== getOpponent(side)) continue;
        const pressure = HEX_DIRS.filter(([dq, dr]) => supplied.has(hexKey(base.q + dq, base.r + dr)));
        if (pressure.length >= 2) {
          cell.bastion = false;
          events.siege[side].push({ ...base });
        }
      }
    }

  if (config.arts) finishArts(state, nextState, events);
  for (const c of board) if (c.shell && !c.fortified) delete c.shell;
  if (rawMoveA === quiet || rawMoveB === quiet) return { nextState, events };
  const cpOwners = MAPS[config.map].points.map((cp) => ({
    cp,
    owner: getCell(board, cp.q, cp.r).owner,
  }));

  for (const { cp, owner } of cpOwners) {
    if (owner === 'A' || owner === 'B') events.vpGained[owner] += cp.vp;
  }
  for (const player of ['A', 'B']) {
    if (events.skills[player] === 'ren')
      events.tribute[player] = cpOwners.filter((p) => p.owner === player).length;
    events.vpGained[player] += events.combo[player] + events.tribute[player];
    if (cpOwners.every((entry) => entry.owner === player)) {
      events.domination[player] = true;
      events.vpGained[player] += 1;
    }
  }

  if (config.encounter%4===3) applyBoss(state,nextState,events);
  nextState.vp.A += events.vpGained.A;
  nextState.vp.B += events.vpGained.B;
  events.vpTotal = { A: nextState.vp.A, B: nextState.vp.B };

  const tilesA = countOwnedTiles(board, 'A');
  const tilesB = countOwnedTiles(board, 'B');
  events.tilesTotal = { A: tilesA, B: tilesB };

  nextState.lastMove = {
    A: { cells: moveA, shapeClass: classA, shapeName: clsA.shapeName },
    B: { cells: moveB, shapeClass: classB, shapeName: clsB.shapeName },
  };

  const isCountedBreach = (cell, attacker) => {
    if (cell.owner !== attacker) return false;
    if (config.homeBaseBastion && config.enableSupplyCutoff && cell.isolatedTurns > 0) return false;
    return true;
  };
  const breachByA = HOME_BASES.B.filter((b) => isCountedBreach(getCell(board, b.q, b.r), 'A')).length;
  const breachByB = HOME_BASES.A.filter((b) => isCountedBreach(getCell(board, b.q, b.r), 'B')).length;

  let winner = null;
  let winReason = null;

  if (breachByA >= 2 && breachByB >= 2) {
    if (nextState.vp.A !== nextState.vp.B) winner = nextState.vp.A > nextState.vp.B ? 'A' : 'B';
    else if (tilesA !== tilesB) winner = tilesA > tilesB ? 'A' : 'B';
    else winner = 'DRAW';
    winReason = 'BASE_BREACH';
  } else if (breachByA >= 2) {
    winner = 'A';
    winReason = 'BASE_BREACH';
  } else if (breachByB >= 2) {
    winner = 'B';
    winReason = 'BASE_BREACH';
  }

  if (!winner && (nextState.vp.A >= config.vpToWin || nextState.vp.B >= config.vpToWin)) {
    if (nextState.vp.A > nextState.vp.B) {
      winner = 'A';
      winReason = 'VP_TARGET';
    } else if (nextState.vp.B > nextState.vp.A) {
      winner = 'B';
      winReason = 'VP_TARGET';
    } else if (tilesA !== tilesB) {
      winner = tilesA > tilesB ? 'A' : 'B';
      winReason = 'VP_TARGET';
    } else if (state.turn >= config.suddenDeathTurn) {
      winner = 'DRAW';
      winReason = 'DRAW';
    }
  }

  if (!winner && state.turn === config.maxTurns) {
    if (nextState.vp.A > nextState.vp.B) {
      winner = 'A';
      winReason = 'TURN_LIMIT_VP';
    } else if (nextState.vp.B > nextState.vp.A) {
      winner = 'B';
      winReason = 'TURN_LIMIT_VP';
    } else if (tilesA > tilesB) {
      winner = 'A';
      winReason = 'TURN_LIMIT_TILES';
    } else if (tilesB > tilesA) {
      winner = 'B';
      winReason = 'TURN_LIMIT_TILES';
    }
  }

  if (!winner && state.turn >= config.suddenDeathTurn) {
    if (nextState.vp.A > nextState.vp.B) {
      winner = 'A';
      winReason = 'SUDDEN_DEATH_VP';
    } else if (nextState.vp.B > nextState.vp.A) {
      winner = 'B';
      winReason = 'SUDDEN_DEATH_VP';
    } else if (tilesA > tilesB) {
      winner = 'A';
      winReason = 'SUDDEN_DEATH_TILES';
    } else if (tilesB > tilesA) {
      winner = 'B';
      winReason = 'SUDDEN_DEATH_TILES';
    } else {
      winner = 'DRAW';
      winReason = 'DRAW';
    }
  }

  events.winner = winner;
  events.winReason = winReason;

  nextState.history.push({
    ...(events.boss ? { boss:events.boss } : {}),
    art: events.art,
    clashes: events.overlapOutcomes,
    points: cpOwners.map(({ cp, owner }) => ({ q: cp.q, r: cp.r, vp: cp.vp, owner })),
    domination: events.domination,
    lanterns: Object.fromEntries(['A','B'].map(p => [p, board.filter(c => c.lantern && c.owner === p).length])),
    armor: Object.fromEntries(['A','B'].map(p => [p, events['move'+p].filter(c => {
      const tile = getCell(board, c.q, c.r);
      return tile.owner === p && tile.fortified;
    }).length])),
    broken: {
      A: events.armorBroken.A.length + events.bastionCracked.A.length,
      B: events.armorBroken.B.length + events.bastionCracked.B.length,
    },
    crown: getCell(board, 0, 0).owner,
    moveA,
    moveB,
    skills: events.skills,
    combo: events.combo,
    siege: events.siege,
    tribute: events.tribute,
    turn: state.turn,
    classA,
    classB,
    shapeNameA: clsA.shapeName,
    shapeNameB: clsB.shapeName,
    clashWinner: events.clashWinner,
    overlapCount: overlap.length,
    vpGained: { ...events.vpGained },
    vpTotal: { ...events.vpTotal },
    pierceA: events.passives.pierce.A.length,
    pierceB: events.passives.pierce.B.length,
    fortifyA: events.passives.fortify.A.length,
    fortifyB: events.passives.fortify.B.length,
    envelopA: events.passives.envelop.A.length,
    envelopB: events.passives.envelop.B.length,
    isolatedA: events.supply.isolated.A.length,
    isolatedB: events.supply.isolated.B.length,
    neutralizedA: events.supply.neutralized.A.length,
    neutralizedB: events.supply.neutralized.B.length,
    craters: events.cratersCreated.length,
  });

  if (winner) {
    nextState.phase = 'FINISHED';
    nextState.winner = winner;
    nextState.winReason = winReason;
  } else {
    nextState.turn = state.turn + 1;
    reshape(nextState);
    nextState.phase = 'PLANNING';
  }

  return { nextState, events };
}

export { hexDistance };

// Fog conceals ownership and orders outside a two-hex scouting radius.
// Terrain, craters, bases, objectives and scores are public information.
export function playerView(state, side) {
  if ((!state.config.fog && !state.eclipse) || state.phase === 'FINISHED') return state;
  const own = state.cells.filter((c) => c.owner === side);
  const cells = state.cells.map((c) => {
    if (c.blocked || c.crater || c.point || getHomeBaseOwner(c.q, c.r) || own.some((a) => hexDistance(a, c) <= 2))
      return c;
    return { ...c, hidden: true, owner: null, fortified: false, shell: false, isolatedTurns: 0 };
  });
  const opp = getOpponent(side);
  const lastMove = { ...state.lastMove };
  if (lastMove[opp])
    lastMove[opp] = {
      ...lastMove[opp],
      cells: lastMove[opp].cells.filter((c) => !getCell(cells, c.q, c.r).hidden),
    };
  const history = state.history.map(({ moveA, moveB, traces, clashes, ...summary }) => ({
    ...summary,
    clashes: clashes?.filter(c => !getCell(cells, c.q, c.r).hidden),
    traces: traces && { [side]: traces[side] },
  }));
  return { ...state, cells, lastMove, history };
}

export function turnView(state, events, side) {
  const nextState = playerView(state, side);
  if (nextState === state) return { nextState, events };
  const visible = (c) => !getCell(nextState.cells, c.q, c.r).hidden;
  const masked = structuredClone(events);
  masked['move' + getOpponent(side)] = masked['move' + getOpponent(side)].filter(visible);
  for (const group of [
    masked.armorBroken,
    masked.passives.pierce,
    masked.passives.envelop,
    masked.passives.fortify,
    masked.supply.isolated,
    masked.supply.neutralized,
  ]) {
    for (const p of ['A', 'B']) group[p] = group[p].filter(visible).map(({ q, r }) => ({ q, r }));
  }
  masked.passives.contestedEnvelop = masked.passives.contestedEnvelop.filter(visible);
  return { nextState, events: masked };
}
