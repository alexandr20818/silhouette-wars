/**
 * bot.js — 4-level AI opponent for Hexagonal Silhouette Wars (R=5, 91 hexes).
 *   Level 1 ('easy'):      Random valid pentahex with light Control Point bias.
 *   Level 2 ('tactical'):  Tactical greedy evaluator (VP, Base Breach/Defense, Armor, Passives, Supply Cut-off).
 *   Level 3 ('predictor'): Adaptive Counter-Predictor tracking opponent's last 3+ class choices + board incentives,
 *                          with ~15% exploration entropy.
 *
 *   Level 4 (master): Simulate simultaneous replies and optimize the final shift.
 *
 * Precomputes all legal board placements of all 186 fixed pentahexes on the 91-hex arena
 * for blazingly fast, zero-bias stratified sampling across SPEAR / SHIELD / PINCER.
 */

import { forecast, storyBias } from './campaign.js';
import {
  SHAPE_CLASSES,
  CLASS_META,
  HEX_DIRS,
  FIXED_PENTAHEXES_BY_CLASS,
  hexKey,
  hexDistance,
} from './classifier.js';

import {
  BOARD_HEXES,
  BOARD_CELL_COUNT,
  HOME_BASES,
  MAPS,
  playerView,
  resolveTurn,
  hexIndex,
  getCell,
  getOpponent,
  getControlPoint,
  getHomeBaseOwner,
  hexVisualX,
  forwardProgress,
  cloneCells,
  findSpearPierceTarget,
  findPincerEnvelopTargets,
  computeSuppliedCells,
  autoCompleteMove,
} from './engine.js';

export const BOT_LEVELS = Object.freeze({
  easy: { id: 'easy', level: 1, name: 'L1 Easy (Random)' },
  tactical: { id: 'tactical', level: 2, name: 'L2 Tactical' },
  master: { id: 'master', level: 4, name: 'L4 Master' },
  predictor: { id: 'predictor', level: 3, name: 'L3 Counter-Predictor' },
});

// Precompute ALL valid 5-hex placements on the 91-hex board, grouped by class.
const PLACEMENTS_BY_CLASS = {
  SPEAR: [],
  SHIELD: [],
  PINCER: [],
};

for (const cls of ['SPEAR', 'SHIELD', 'PINCER']) {
  const list = PLACEMENTS_BY_CLASS[cls];
  for (const shape of FIXED_PENTAHEXES_BY_CLASS[cls]) {
    for (let hIdx = 0; hIdx < BOARD_CELL_COUNT; hIdx++) {
      const origin = BOARD_HEXES[hIdx];
      const idx = [];
      let fits = true;
      for (let j = 0; j < 5; j++) {
        const ti = hexIndex(origin.q + shape.cells[j].q, origin.r + shape.cells[j].r);
        if (ti === -1) {
          fits = false;
          break;
        }
        idx.push(ti);
      }
      if (!fits) continue;
      const cells = idx.map((i) => ({ q: BOARD_HEXES[i].q, r: BOARD_HEXES[i].r }));
      list.push({
        cells,
        idx,
        shapeClass: cls,
        shapeName: shape.name,
      });
    }
  }
}

/**
 * Build fast 91-hex anchor & crater lookup masks.
 */
function buildMasks(boardCells, player) {
  const craterMask = new Uint8Array(BOARD_CELL_COUNT);
  const anchorMask = new Uint8Array(BOARD_CELL_COUNT);
  let hasOwned = false;

  for (let i = 0; i < BOARD_CELL_COUNT; i++) {
    const cell = boardCells[i];
    if (cell.crater || cell.blocked) craterMask[i] = 1;
    if (cell.owner === player) {
      hasOwned = true;
      anchorMask[i] = 1;
      for (const [dq, dr] of HEX_DIRS) {
        const ni = hexIndex(cell.q + dq, cell.r + dr);
        if (ni !== -1) anchorMask[ni] = 1;
      }
    }
  }

  if (!hasOwned) {
    for (const b of boardCells[0].terrain === 'outside'
      ? boardCells.filter((c) => c.start === player)
      : HOME_BASES[player]) {
      const bi = hexIndex(b.q, b.r);
      if (bi !== -1) anchorMask[bi] = 1;
    }
  }

  return { craterMask, anchorMask };
}

/**
 * Fast stratified sampling of valid anchored pentahexes covering SPEAR, SHIELD, PINCER.
 */
export function sampleValidCandidates(state, player, perClassLimit = 36, rng = Math.random) {
  const { craterMask, anchorMask } = buildMasks(state.cells, player);
  const sampled = [];
  const opp = getOpponent(player);
  const ownBaseThreatened = HOME_BASES[player].some((b) => getCell(state.cells, b.q, b.r).owner === opp);

  for (const cls of ['SPEAR', 'SHIELD', 'PINCER']) {
    const all = PLACEMENTS_BY_CLASS[cls];
    const valid = [];
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      const idx = p.idx;
      if (craterMask[idx[0]] | craterMask[idx[1]] | craterMask[idx[2]] | craterMask[idx[3]] | craterMask[idx[4]]) {
        continue;
      }
      if (
        (anchorMask[idx[0]] |
          anchorMask[idx[1]] |
          anchorMask[idx[2]] |
          anchorMask[idx[3]] |
          anchorMask[idx[4]]) ===
        0
      ) {
        continue;
      }
      valid.push(p);
    }

    if (valid.length <= perClassLimit) {
      for (let i = 0; i < valid.length; i++) sampled.push(valid[i]);
    } else {
      const chosen = new Set();
      const urgent = [];

      for (let i = 0; i < valid.length; i++) {
        const p = valid[i];
        let isUrgent = false;
        for (let j = 0; j < 5; j++) {
          const c = p.cells[j];
          if (state.cells[p.idx[j]].point) {
            isUrgent = true;
            break;
          }
          if (getHomeBaseOwner(c.q, c.r) === opp) {
            isUrgent = true;
            break;
          }
          if (ownBaseThreatened && getHomeBaseOwner(c.q, c.r) === player) {
            isUrgent = true;
            break;
          }
        }
        if (isUrgent) urgent.push(i);
      }

      const urgentQuota = Math.min(urgent.length, Math.floor(perClassLimit * 0.45));
      for (let k = 0; k < urgentQuota; k++) {
        const pickIdx = k + Math.floor(rng() * (urgent.length - k));
        const tmp = urgent[k];
        urgent[k] = urgent[pickIdx];
        urgent[pickIdx] = tmp;
        chosen.add(urgent[k]);
        sampled.push(valid[urgent[k]]);
      }

      let guard = 0;
      while (chosen.size < perClassLimit && guard < perClassLimit * 8) {
        guard++;
        const r = Math.floor(rng() * valid.length);
        if (!chosen.has(r)) {
          chosen.add(r);
          sampled.push(valid[r]);
        }
      }
    }
  }

  return sampled;
}

/**
 * Predict opponent's next class probability distribution for Level 3 Counter-Predictor.
 */
export function predictOpponentClasses(state, player) {
  const opp = getOpponent(player);
  const board = state.cells;
  const weights = { SPEAR: 1.0, SHIELD: 1.0, PINCER: 1.0 };

  const oppClasses = state.history.map((h) => (opp === 'A' ? h.classA : h.classB));
  const recent3 = oppClasses.slice(-3);

  if (recent3.length >= 1) {
    const last = recent3[recent3.length - 1];
    const counts = { SPEAR: 0, SHIELD: 0, PINCER: 0 };
    for (const c of recent3) counts[c]++;

    for (const cls of ['SPEAR', 'SHIELD', 'PINCER']) {
      if (counts[cls] >= 2) weights[cls] += 0.55 * counts[cls];
    }

    if (oppClasses.length >= 2) {
      let repeats = 0;
      let switches = 0;
      const transitions = { SPEAR: 0, SHIELD: 0, PINCER: 0 };
      for (let i = 1; i < oppClasses.length; i++) {
        if (oppClasses[i] === oppClasses[i - 1]) repeats++;
        else switches++;
        if (oppClasses[i - 1] === last) transitions[oppClasses[i]]++;
      }
      const repeatProb = repeats / (repeats + switches);
      if (repeatProb >= 0.55) {
        weights[last] += 0.65;
      } else if (repeatProb <= 0.35) {
        weights[last] *= 0.72;
        for (const cls of ['SPEAR', 'SHIELD', 'PINCER']) {
          if (transitions[cls] > 0) weights[cls] += 0.45 * transitions[cls];
        }
      }
    }

    const myLast = state.lastMove[player]?.shapeClass;
    if (myLast) {
      weights[CLASS_META[myLast].losesTo] += 0.35;
    }
  }

  let myFortifiedFront = 0;
  let oppUnfortifiedCP = 0;
  let myExposedNearOpp = 0;

  for (let i = 0; i < BOARD_CELL_COUNT; i++) {
    const cell = board[i];
    if (cell.owner === player && cell.fortified) {
      if (cell.point || forwardProgress(player, cell.r) >= 3) {
        myFortifiedFront++;
      }
    }
    if (cell.owner === opp && !cell.fortified && cell.point) {
      oppUnfortifiedCP++;
    }
    if (cell.owner === player && !cell.fortified && forwardProgress(player, cell.r) >= 4) {
      myExposedNearOpp++;
    }
  }

  if (myFortifiedFront >= 2) weights.SPEAR += 0.55;
  if (oppUnfortifiedCP >= 1) weights.SHIELD += 0.45;
  if (myExposedNearOpp >= 2) weights.PINCER += 0.35;

  const total = weights.SPEAR + weights.SHIELD + weights.PINCER;
  return {
    SPEAR: weights.SPEAR / total,
    SHIELD: weights.SHIELD / total,
    PINCER: weights.PINCER / total,
  };
}

/**
 * Evaluate a single hex candidate placement (strictly A/B symmetric).
 */
function evaluateCandidate(state, player, candidate, context) {
  const { cells: board, config } = state;
  const opp = getOpponent(player);
  const { cells, idx, shapeClass } = candidate;

  let score = 0;
  let enemyHits = 0;
  let flippedEnemy = 0;

  const oppBaseCells = HOME_BASES[opp];
  const ownBaseCells = HOME_BASES[player];
  const preOppBaseOwnedByMe = oppBaseCells.filter((b) => getCell(board, b.q, b.r).owner === player).length;
  const preOwnBaseOwnedByOpp = ownBaseCells.filter((b) => getCell(board, b.q, b.r).owner === opp).length;
  const preOwnBaseCracked = ownBaseCells.filter(
    (b) =>
      getCell(board, b.q, b.r).owner === player && config.homeBaseBastion && !getCell(board, b.q, b.r).bastion,
  ).length;

  const sim = cloneCells(board);

  let newOppBaseCaptured = 0;
  let newOppBaseCracked = 0;
  let ownBaseRecaptured = 0;
  let ownBaseRepaired = 0;
  let ownBaseDefended = 0;
  let clashZoneTouches = 0;

  for (let j = 0; j < 5; j++) {
    const c = cells[j];
    const ci = idx[j];
    const pre = board[ci];
    const cp = getControlPoint(c.q, c.r, state.config.map);
    const fp = forwardProgress(player, c.r);
    const baseOwner = getHomeBaseOwner(c.q, c.r);
    const centerDist = Math.abs(hexVisualX(c.q, c.r));

    if (cp || pre.owner === opp || context.oppFrontierMask[ci] || context.oppLastMoveMask[ci]) {
      clashZoneTouches++;
    }

    if (pre.owner === opp) {
      enemyHits++;
      const blockedByArmor = config.fortifyBlocksNonSpear && pre.fortified && (pre.shell || shapeClass !== SHAPE_CLASSES.SPEAR);
      const blockedByBastion = config.homeBaseBastion && baseOwner === opp && pre.bastion;

      if (blockedByArmor) {
        sim[ci].fortified = false;
        score += cp ? 3.0 : 1.5;
      } else if (blockedByBastion) {
        sim[ci].bastion = false;
        sim[ci].fortified = false;
        newOppBaseCracked++;
      } else {
        sim[ci].owner = player;
        sim[ci].fortified = false;
        sim[ci].bastion = false;
        flippedEnemy++;
        score += pre.fortified ? 6.5 : 4.7;
        if (cp) score += cp.vp === 2 ? 17.5 : 10.5;
        if (baseOwner === opp) newOppBaseCaptured++;
        if (baseOwner === player) ownBaseRecaptured++;
      }
    } else if (pre.owner === null) {
      sim[ci].owner = player;
      sim[ci].fortified = false;
      score += 2.2 + fp * 0.36 - centerDist * 0.14;
      if (cp) score += cp.vp === 2 ? 15.5 : 9.2;
      if (baseOwner === opp) newOppBaseCaptured++;
      if (baseOwner === player) ownBaseDefended++;
    } else {
      score += 0.25;
      if (cp) {
        const threatened = context.oppFrontierMask[ci];
        score += threatened ? (cp.vp === 2 ? 6.8 : 4.0) : 0.9;
      }
      if (baseOwner === player && config.homeBaseBastion && !pre.bastion && shapeClass === SHAPE_CLASSES.SHIELD) {
        ownBaseRepaired++;
      }
      if (baseOwner === player && (context.enemyNearOwnBase || preOwnBaseCracked > 0)) {
        ownBaseDefended++;
      }
      if (pre.isolatedTurns > 0) score += 1.2;
    }
  }

  // Base Breach offense & defense
  const oppNearVpWin = state.vp[opp] >= config.vpToWin - 4;
  const totalOppBase = preOppBaseOwnedByMe + newOppBaseCaptured;
  if (totalOppBase >= 2) {
    score += 95;
  } else if (newOppBaseCaptured === 1) {
    score += oppNearVpWin ? 10 : 18;
  }
  if (newOppBaseCracked > 0) {
    const siegeValue = oppNearVpWin ? 2.0 : state.turn >= 3 ? 5.2 : 2.6;
    score += newOppBaseCracked * siegeValue;
  }

  if (oppNearVpWin || state.vp[opp] > state.vp[player]) {
    let deniedOppCp = 0;
    for (let j = 0; j < 5; j++) {
      const c = cells[j];
      const cp = getControlPoint(c.q, c.r, state.config.map);
      if (cp && board[idx[j]].owner === opp && sim[idx[j]].owner === player) {
        deniedOppCp += cp.vp;
      }
    }
    score += deniedOppCp * (oppNearVpWin ? 5.8 : 2.6);
  }

  if (preOwnBaseOwnedByOpp >= 1) {
    score += ownBaseRecaptured * 68;
    if (ownBaseRecaptured === 0) score -= 28;
  }
  if (preOwnBaseCracked >= 1 && context.enemyNearOwnBase) {
    score += ownBaseRepaired * 18 + ownBaseDefended * 11.5;
    if (ownBaseRepaired === 0 && ownBaseDefended === 0 && totalOppBase < 2) score -= 16;
  } else if (context.enemyNearOwnBase) {
    score += ownBaseDefended * 4.5;
  }

  // Class passives evaluation
  if (config.enableClassPassives) {
    if (shapeClass === SHAPE_CLASSES.SPEAR) {
      if (enemyHits >= 2) {
        const target = findSpearPierceTarget(sim, player, cells);
        if (target) {
          const ti = hexIndex(target.q, target.r);
          const tCell = sim[ti];
          const tCp = getControlPoint(target.q, target.r, state.config.map);
          const tBase = getHomeBaseOwner(target.q, target.r);
          const tBastion = config.homeBaseBastion && tBase === opp && tCell.bastion;
          if (tBastion) {
            sim[ti].bastion = false;
            score += 4.2;
          } else {
            sim[ti].owner = player;
            sim[ti].fortified = false;
            score += 5.0;
            if (tCp) score += tCp.vp === 2 ? 12.0 : 7.0;
            if (tBase === opp) score += totalOppBase + 1 >= 2 ? 85 : 15;
            if (tCell.fortified) score += 2.4;
          }
        }
      } else if (clashZoneTouches >= 2) {
        const target = findSpearPierceTarget(sim, player, cells);
        if (target) score += 2.4;
      }
      let fortifiedHits = 0;
      for (let j = 0; j < 5; j++) {
        if (board[idx[j]].owner === opp && board[idx[j]].fortified) fortifiedHits++;
      }
      if (fortifiedHits > 0) score += fortifiedHits * 2.5;
    } else if (shapeClass === SHAPE_CLASSES.SHIELD) {
      let fortifyVal = 0;
      for (let j = 0; j < 5; j++) {
        const ci = idx[j];
        if (sim[ci].owner !== player) continue;
        const c = cells[j];
        const cp = getControlPoint(c.q, c.r, state.config.map);
        const baseOwner = getHomeBaseOwner(c.q, c.r);
        const threatened = context.oppFrontierMask[ci];
        if (cp) fortifyVal += cp.vp === 2 ? 3.9 : 2.5;
        else if (baseOwner === player && (context.enemyNearOwnBase || preOwnBaseCracked > 0)) fortifyVal += 3.4;
        else if (baseOwner === opp) fortifyVal += 2.9;
        else if (threatened) fortifyVal += 1.0;
        else fortifyVal += 0.25;
      }
      if (state.vp[player] >= state.vp[opp] + 2) fortifyVal += 1.5;
      score += fortifyVal;
    } else if (shapeClass === SHAPE_CLASSES.PINCER) {
      const envTargets = findPincerEnvelopTargets(sim, player, cells);
      for (const t of envTargets) {
        const ti = hexIndex(t.q, t.r);
        const preT = board[ti];
        const tCp = getControlPoint(t.q, t.r, state.config.map);
        const tBase = getHomeBaseOwner(t.q, t.r);
        const tBastion = config.homeBaseBastion && tBase === opp && preT.bastion;
        if (tBastion) {
          sim[ti].bastion = false;
          score += 5.0;
        } else {
          sim[ti].owner = player;
          sim[ti].fortified = false;
          score += preT.owner === opp ? 6.6 : 4.2;
          if (tCp) score += tCp.vp === 2 ? 14.5 : 8.8;
          if (tBase === opp) score += totalOppBase + 1 >= 2 ? 85 : 15;
        }
      }
      if (clashZoneTouches >= 2) {
        score += 0.9 + Math.min(3, clashZoneTouches) * 0.32;
      }
    }
  }

  // Domination bonus
  const cpsControlled = MAPS[state.config.map].points.filter(
    (cp) => getCell(sim, cp.q, cp.r).owner === player,
  ).length;
  if (cpsControlled === 3) score += 11.0;

  // Late-game VP finish awareness
  const projectedVpGain =
    MAPS[state.config.map].points.reduce(
      (acc, cp) => acc + (getCell(sim, cp.q, cp.r).owner === player ? cp.vp : 0),
      0,
    ) + (cpsControlled === 3 ? 1 : 0);
  if (state.vp[player] + projectedVpGain >= config.vpToWin) {
    score += 28;
  }

  // Supply Cut-off evaluation
  if (config.enableSupplyCutoff) {
    const mySupplied = computeSuppliedCells(sim, player);
    let myNewlyIsolated = 0;
    for (let j = 0; j < 5; j++) {
      const c = cells[j];
      if (sim[idx[j]].owner === player && !mySupplied.has(hexKey(c.q, c.r))) myNewlyIsolated++;
    }
    if (totalOppBase < 2) {
      score -= myNewlyIsolated * 3.0;
    } else if (config.homeBaseBastion) {
      const suppliedBreach = oppBaseCells.filter(
        (b) => getCell(sim, b.q, b.r).owner === player && mySupplied.has(hexKey(b.q, b.r)),
      ).length;
      if (suppliedBreach < 2) score -= 92;
    }

    if (flippedEnemy > 0) {
      const oppSuppliedAfter = computeSuppliedCells(sim, opp);
      let newlyCutOff = 0;
      for (let i = 0; i < BOARD_CELL_COUNT; i++) {
        if (sim[i].owner === opp) {
          const k = hexKey(sim[i].q, sim[i].r);
          if (!oppSuppliedAfter.has(k) && context.oppSuppliedBefore.has(k)) {
            newlyCutOff++;
            if (getControlPoint(sim[i].q, sim[i].r, state.config.map)) score += 4.0;
          }
        }
      }
      score += newlyCutOff * 3.0;
    }
  }

  // Level 3 Counter-Predictor RPS adjustment
  if (context.oppClassProbs) {
    const meta = CLASS_META[shapeClass];
    const winProb = context.oppClassProbs[meta.beats];
    const loseProb = context.oppClassProbs[meta.losesTo];
    const clashScale = Math.min(2.0, 0.5 + clashZoneTouches * 0.42);
    score += clashScale * (winProb * 10.5 - loseProb * 9.5);
  }

  // Opening momentum toward midline Control Points (r = 0)
  if (state.turn === 1) {
    let midlineHits = 0;
    let maxFp = 0;
    for (let j = 0; j < 5; j++) {
      if (cells[j].r === 0) midlineHits++;
      const fp = forwardProgress(player, cells[j].r);
      if (fp > maxFp) maxFp = fp;
    }
    score += midlineHits * 1.4 + maxFp * 0.45;
  }

  return score;
}

function buildEvalContext(state, player, includePrediction) {
  const opp = getOpponent(player);
  const board = state.cells;
  const oppFrontierMask = new Uint8Array(BOARD_CELL_COUNT);
  const oppLastMoveMask = new Uint8Array(BOARD_CELL_COUNT);
  let enemyNearOwnBase = false;

  for (let i = 0; i < BOARD_CELL_COUNT; i++) {
    const cell = board[i];
    if (cell.owner === opp) {
      oppFrontierMask[i] = 1;
      for (const [dq, dr] of HEX_DIRS) {
        const ni = hexIndex(cell.q + dq, cell.r + dr);
        if (ni !== -1) oppFrontierMask[ni] = 1;
      }
      for (const b of HOME_BASES[player]) {
        if (hexDistance(cell, b) <= 3) enemyNearOwnBase = true;
      }
    }
  }

  const oppLast = state.lastMove[opp];
  if (oppLast && oppLast.cells) {
    for (const c of oppLast.cells) {
      const ci = hexIndex(c.q, c.r);
      if (ci !== -1) oppLastMoveMask[ci] = 1;
    }
  }

  const oppSuppliedBefore = state.config.enableSupplyCutoff ? computeSuppliedCells(board, opp) : new Set();
  const oppClassProbs = includePrediction ? predictOpponentClasses(state, player) : null;

  return {
    oppFrontierMask,
    oppLastMoveMask,
    enemyNearOwnBase,
    oppSuppliedBefore,
    oppClassProbs,
  };
}

/**
 * Choose a valid 5-hex move for `player` at difficulty `level` ('easy' | 'tactical' | 'predictor' | 'master').
 */
export function chooseBotMove(state, player, level = 'tactical', rng = Math.random) {
  state = playerView(state, player);
  const story = player==='B' && Number.isInteger(state.config.encounter);
  const power = story && forecast(state);
  const master = level === 'master' || level === 4;
  const boss = story && state.config.encounter%4===3;
  const perClass = master ? (boss ? 76 : 52) : level === 'easy' ? 20 : level === 'tactical' ? 28 : 32;
  const candidates = sampleValidCandidates(state, player, perClass, rng);
  if (candidates.length === 0) {
    return autoCompleteMove(state, player, []);
  }

  if (level === 'easy' || level === 1) {
    // Early opponents form up on their own bank before contesting the crown.
    const opening = story && (state.turn===1 || (state.turn===2 &&
      (state.config.encounter===4 || rng() < [.85,.60,.45,0,1,.15,.10][state.config.encounter])));
    const homePlans = opening ? candidates.filter(m=>m.cells.every(c=>c.r<0 || c.r===0 && !getControlPoint(c.q,c.r,state.config.map))) : [];
    let best = candidates[0];
    let bestScore = -Infinity;
    for (const cand of homePlans.length?homePlans:candidates) {
      let sc = rng() * 18 + (story ? storyBias(state,cand,power) * (state.config.encounter===0 ? .12 : .4) : 0);
      for (const c of cand.cells) {
        const cp = getControlPoint(c.q, c.r, state.config.map);
        if (cp) sc += cp.vp * (story && state.config.encounter<5 ? .55 : 1.4);
        sc += forwardProgress(player, c.r) * 0.14;
      }
      if (sc > bestScore) {
        bestScore = sc;
        best = cand;
      }
    }
    return best.cells.map((c) => ({ q: c.q, r: c.r }));
  }

  const isPredictor = master || level === 'predictor' || level === 3;
  const context = buildEvalContext(state, player, isPredictor);

  const scored = candidates.map((cand) => {
    let base = evaluateCandidate(state, player, cand, context);
    if (story) {
      base+=storyBias(state,cand,power);
      // Experienced bosses defend the crown instead of rushing the back line.
      if (isPredictor) {
        for (const {q,r} of cand.cells) {
          const tile=getCell(state.cells,q,r);
          if (tile.point) base+=tile.point.vp*(tile.owner===player?4:11);
        }
      }
    }
    if (state.config.arts) {
      // Prioritize an unbroken advance once we reach the river line.
      const distance = (c) => Math.min(...HOME_BASES[getOpponent(player)].map((h) => hexDistance(c, h)));
      const front = Math.min(...cand.cells.map(distance));
      base += Math.max(0, 6 - front) * (isPredictor ? 11 : 8);
      for (const c of cand.cells)
        if (distance(c) <= 1 && getCell(state.cells, c.q, c.r).owner !== player) base += 6;
      if ((state.config.forwardStart || story && state.config.encounter%4===3) && state.turn >= 2 && cand.cells.some(({q,r}) => {
        const tile = getCell(state.cells, q, r);
        return tile.point?.vp === 1 && tile.owner !== player;
      })) base += 12;
      if (state.art[player].xp[cand.shapeClass] === 1) base += 2;
    }
    if (state.config.combos && !state.chain[player].includes(cand.shapeClass)) {
      base += state.chain[player].length === 2 ? 10 : 1;
    }
    if (state.config.siege && state.config.homeBaseBastion) {
      for (const pos of HOME_BASES[getOpponent(player)]) {
        if (
          getCell(state.cells, pos.q, pos.r).bastion &&
          cand.cells.filter((c) => hexDistance(c, pos) === 1).length >= 2
        )
          base += 3;
      }
    }
    const jitter = (rng() - 0.5) * (isPredictor ? 1.1 : 0.9);
    return { cand, score: base + jitter, rawScore: base };
  });

  scored.sort((a, b) => b.score - a.score);

  // Road opponents sometimes pursue a secondary plan. Bosses play their best line.
  if (story && state.config.difficulty==='easy' && !power && state.config.encounter%4!==3 && level==='tactical') {
    const chance=[0,0,.58,.46,.28][Math.floor(state.config.encounter/4)];
    if (rng()<chance) {
      const pool=scored.filter(({cand})=>storyBias(state,cand,null)>0);
      if (!pool.length) return scored[0].cand.cells.map(({q,r})=>({q,r}));
      return pool[Math.floor(rng()*pool.length)].cand.cells.map(({q,r})=>({q,r}));
    }
  }
  if (master) {
    const plan = anticipate(state, player, scored, context.oppClassProbs, boss, rng);
    return plan.cells.map(({q,r})=>({q,r}));
  }
  if (isPredictor && scored.length > 1 && rng() < 0.15) {
    const pool = scored.slice(0, Math.min(6, scored.length));
    const bestByClass = new Map();
    for (const item of scored) {
      if (!bestByClass.has(item.cand.shapeClass)) bestByClass.set(item.cand.shapeClass, item);
      if (bestByClass.size === 3) break;
    }
    for (const item of bestByClass.values()) {
      if (!pool.includes(item)) pool.push(item);
    }

    const topScore = pool[0].score;
    const temp = 4.0;
    const exps = pool.map((p) => Math.exp(Math.max(-10, (p.score - topScore) / temp)));
    const sumExp = exps.reduce((a, b) => a + b, 0);
    let r = rng() * sumExp;
    for (let i = 0; i < pool.length; i++) {
      r -= exps[i];
      if (r <= 0) return pool[i].cand.cells.map((c) => ({ q: c.q, r: c.r }));
    }
  }

  return scored[0].cand.cells.map((c) => ({ q: c.q, r: c.r }));
}

export function botOrder(state, side, move) {
  if (!state.config.generals || state.spent[side]) return false;
  const view = playerView(state, side);
  const cells = move.map((c) => getCell(view.cells, c.q, c.r));
  const enemy = getOpponent(side);
  switch (state.config['general' + side]) {
    case 'akira':
      return cells.some((c) => c.owner === enemy && (c.bastion || c.fortified));
    case 'tomoe':
      return state.turn >= 3 && cells.some((c) => c.point || getHomeBaseOwner(c.q, c.r) === side);
    case 'ren':
      return (
        state.turn >= 3 &&
        MAPS[state.config.map].points.filter(
          (p) => getCell(view.cells, p.q, p.r).owner === side || cells.some((c) => c.q === p.q && c.r === p.r),
        ).length >= (state.turn >= 7 ? 1 : 2)
      );
    default:
      return false;
  }
}


// Evaluate both sides on the same public position. A terminal result outweighs
// any material gain. Otherwise favor points, hard-to-retake objectives and supply.
export function outcomeScore(state, side, move, response, order=false) {
  const rival = getOpponent(side);
  const [a,b] = side==='A' ? [move,response] : [response,move];
  const {nextState:n} = resolveTurn(state,a,b,{[side]:order});
  if (n.winner) return n.winner===side ? 1000 : n.winner===rival ? -1000 : 0;
  let value = (n.vp[side]-n.vp[rival])*20;
  for (const c of n.cells) {
    if (!c.owner) continue;
    const home = getHomeBaseOwner(c.q,c.r);
    const strength = (c.isolatedTurns ? -0.6 : 1) + (c.point?.vp || 0)*6 +
      (c.fortified || c.shell ? 1.6 : 0) + (home && home!==c.owner ? 13 : 0);
    value += c.owner===side ? strength : -strength;
  }
  if (state.config.arts) value += 3*(n.art[side].seals-n.art[rival].seals);
  return value;
}

function anticipate(state, player, scored, probs, boss, rng) {
  const rival = getOpponent(player);
  // A masked board cannot reliably generate anchored enemy placements.
  if (state.cells.some(c=>c.hidden)) return scored[0].cand;
  const context = buildEvalContext(state,rival,false);
  const responses = sampleValidCandidates(state,rival,22,rng)
    .map(cand=>({cand,score:evaluateCandidate(state,rival,cand,context)}))
    .sort((a,b)=>b.score-a.score);
  if (!responses.length) return scored[0].cand;
  const varied = (list,count) => {
    const set = new Set(list.slice(0,count));
    for (const cls of ['SPEAR','SHIELD','PINCER']) {
      const best=list.find(x=>x.cand.shapeClass===cls);
      if (best) set.add(best);
    }
    return [...set];
  };
  const replies=varied(responses,boss?3:1);
  let best=-Infinity, choice=scored[0].cand;
  for (const {cand,score} of varied(scored,boss?9:5)) {
    let total=0, weight=0, worst=Infinity;
    const order=botOrder(state,player,cand.cells);
    for (const r of replies) {
      const w=(.15+probs[r.cand.shapeClass])/(1+(responses[0].score-r.score)/20);
      const v=outcomeScore(state,player,cand.cells,r.cand.cells,order);
      total+=v*w;
      weight+=w;
      worst=Math.min(worst,v);
    }
    const value=.78*total/weight + .22*worst + .24*score;
    if(value>best) {best=value;choice=cand}
  }
  return choice;
}
