// The two-phase solver (Herbert Kociemba's algorithm), with a work-budgeted
// optimizing driver in the spirit of Chen Shuang's min2phase.
//
// Phase 1 searches (IDA* over the flip, twist and slice coordinates) for a
// shortest path into the subgroup G1 = <U, D, R2, F2, L2, B2>; phase 2
// searches inside G1 (IDA* over the corner, U/D-edge and slice permutations)
// for a shortest finish. The driver enumerates phase-1 solutions of growing
// length and lets each one try to finish under the best total found so far,
// so the first solution is only a starting point: the search keeps improving
// it until its node budget is spent. A phase-1 prefix that ends on a phase-2
// move is not finished separately: that move can open phase 2 instead, which
// the search reaches from the shorter prefix.
//
// The same cube is attacked from several views in turn (the plain cube, two
// whole-cube rotations that re-aim the G1 axis, and the inverse of each):
// phase lengths differ per view, and every view shares one best length, so a
// view searched late only hunts for solutions shorter than the best already
// found. Each view gets one contiguous slice of the budget (whatever it does
// not use rolls on to the next): restarting a view's enumeration in small
// rounds would repay the cost of reaching the deep phase-1 levels again and
// again, which measurably weakens the search.
//
// Determinism: the budget counts search nodes, never the clock, and every
// order (views, moves, depths) is fixed, so a cube always gets the same
// answer. Move sequences never turn a face twice in a row, and inside one
// axis the lower face always comes first (U before D, R before L, F before
// B): opposite turns commute, so some shortest solution always has this
// shape, and the restriction only prunes duplicates.

import { Cube, inverseMove, mergeMoves } from './cube.mjs';
import {
  tables, getFlip, getTwist, getSlice, getCornerPerm, getUDEdgePerm, getSlicePerm,
  phase1Bound, phase2Bound, PHASE2_MOVES,
} from './tables.mjs';
import { VIEW_B_UP, VIEW_R_UP } from './rotate.mjs';

const IN_PHASE2 = new Uint8Array(18);
for (const m of PHASE2_MOVES) IN_PHASE2[m] = 1;

function nextMoves(moves, lastFace) {
  return moves.filter((m) => {
    const face = (m / 3) | 0;
    return face !== lastFace && face !== lastFace - 3;
  });
}
const NEXT1 = [];
const NEXT2 = [];
for (let last = -1; last < 6; last++) {
  NEXT1.push(Int8Array.from(nextMoves(Array.from({ length: 18 }, (_, m) => m), last)));
  NEXT2.push(Int8Array.from(nextMoves(PHASE2_MOVES, last)));
}

/**
 * One view's search against the shared state {limit, found, onSolution}:
 * records every solution shorter than state.limit through onSolution, and
 * returns true when it exhausted the search under the limit, false when the
 * node cap stopped it. With firstOnly it stops at the first solution.
 */
function solveView(T, cube, ctx, state, firstOnly) {
  const flip0 = getFlip(cube);
  const twist0 = getTwist(cube);
  const slice0 = getSlice(cube);
  const path = new Int8Array(48);
  const scratch = cube.clone();

  function phase2(depth, togo, cp, ep, sp, lastFace) {
    if (++ctx.spent > ctx.cap) {
      ctx.stop = true;
      return false;
    }
    if (togo === 0) return cp === 0 && ep === 0 && sp === 0;
    if (phase2Bound(T, cp, ep, sp) > togo) return false;
    for (const m of NEXT2[lastFace + 1]) {
      path[depth] = m;
      const done = phase2(
        depth + 1, togo - 1,
        T.cornerPermMove[cp * 18 + m], T.edgePermMove[ep * 18 + m], T.slicePermMove[sp * 18 + m],
        (m / 3) | 0,
      );
      if (done) return true;
      if (ctx.stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    scratch.cp = cube.cp.slice();
    scratch.co = cube.co.slice();
    scratch.ep = cube.ep.slice();
    scratch.eo = cube.eo.slice();
    for (let i = 0; i < d1; i++) scratch.turn(path[i]);
    const cp = getCornerPerm(scratch);
    const ep = getUDEdgePerm(scratch);
    const sp = getSlicePerm(scratch);
    const lastFace = d1 === 0 ? -1 : (path[d1 - 1] / 3) | 0;
    for (let d2 = phase2Bound(T, cp, ep, sp); d1 + d2 < state.limit; d2++) {
      if (phase2(d1, d2, cp, ep, sp, lastFace)) {
        state.onSolution(Array.from(path.subarray(0, d1 + d2)));
        return;
      }
      if (ctx.stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, lastFace) {
    if (++ctx.spent > ctx.cap) {
      ctx.stop = true;
      return;
    }
    if (togo === 0) {
      if (flip === 0 && twist === 0 && slice === 0 && (depth === 0 || !IN_PHASE2[path[depth - 1]])) {
        startPhase2(depth);
      }
      return;
    }
    if (phase1Bound(T, flip, twist, slice) > togo) return;
    for (const m of NEXT1[lastFace + 1]) {
      path[depth] = m;
      phase1(
        depth + 1, togo - 1,
        T.flipMove[flip * 18 + m], T.twistMove[twist * 18 + m], T.sliceMove[slice * 18 + m],
        (m / 3) | 0,
      );
      if (ctx.stop || (firstOnly && state.found)) return;
    }
  }

  for (let d1 = 0; d1 < state.limit && !ctx.stop && !(firstOnly && state.found); d1++) {
    phase1(0, d1, flip0, twist0, slice0, -1);
  }
  return !ctx.stop;
}

/** The views of a cube: {cube, unmap} pairs, in the order they are searched. */
function viewsOf(cube) {
  const facelets = cube.toFacelets();
  const plain = [
    { cube, unmap: (mv) => mv },
    { cube: Cube.fromFacelets(VIEW_B_UP.apply(facelets)), unmap: (mv) => mv.map((m) => VIEW_B_UP.moveBack(m)) },
    { cube: Cube.fromFacelets(VIEW_R_UP.apply(facelets)), unmap: (mv) => mv.map((m) => VIEW_R_UP.moveBack(m)) },
  ];
  const views = [];
  for (const v of plain) {
    views.push(v);
    views.push({
      cube: v.cube.inverse(),
      unmap: (mv) => v.unmap(mv.slice().reverse().map(inverseMove)),
    });
  }
  return views;
}

/**
 * Solves a cubie cube within a fixed node budget shared by all views.
 * Returns the shortest move list found (numbers 0..17), or null when no
 * view managed to find a solution at all.
 */
export function solveCube(cube, budget) {
  if (cube.isSolved()) return [];
  const T = tables();
  const state = {
    limit: 23, // only solutions of at most 22 moves are ever recorded
    found: false,
    best: null,
    onSolution(moves) {
      const merged = mergeMoves(moves);
      if (this.best === null || merged.length < this.best.length) {
        this.best = merged;
        this.limit = merged.length;
        this.found = true;
      }
    },
  };
  const ctx = { spent: 0, cap: 0, stop: false };
  const runView = (view, firstOnly) => {
    const restore = state.onSolution;
    state.onSolution = (mv) => restore.call(state, view.unmap(mv));
    const finished = solveView(T, view.cube, ctx, state, firstOnly);
    state.onSolution = restore;
    return finished;
  };
  const views = viewsOf(cube);

  // Guarantee pass: a first solution, widening the net if the small cap was
  // not enough, so an answer almost always exists before the optimizing
  // pass starts spending. The plain view goes first; if it is unlucky (its
  // phase-1 enumeration can dawdle on some cubes), its inverse is next.
  for (const widen of [300000, 2400000]) {
    ctx.stop = false;
    ctx.cap = ctx.spent + widen;
    runView(views[0], true);
    if (state.found) break;
    ctx.stop = false;
    ctx.cap = ctx.spent + widen;
    runView(views[1], true);
    if (state.found) break;
  }

  // Optimizing pass: each view in turn, one contiguous slice of what is
  // left (an equal share of the remainder, so a view that finishes early
  // rolls its share on), until the budget is spent or the best length
  // reaches 14, the most any of this contest's scrambles can reward.
  for (let i = 0; i < views.length && ctx.spent < budget && state.limit > 14; i++) {
    const share = Math.ceil((budget - ctx.spent) / (views.length - i));
    ctx.stop = false;
    ctx.cap = Math.min(budget, ctx.spent + share);
    runView(views[i], false);
  }

  if (!state.found) {
    // Last resort, still deterministic: a wide first-solution search.
    ctx.stop = false;
    ctx.cap = ctx.spent + 20000000;
    runView(views[0], true);
  }
  return state.best;
}
