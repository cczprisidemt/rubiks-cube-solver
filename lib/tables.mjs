// Coordinates and lookup tables for the two-phase search.
//
// The search never touches cubies directly; it walks small integer
// coordinates whose transitions are precomputed once at start-up:
//
//   phase 1 (reach the subgroup G1 = <U, D, R2, F2, L2, B2>):
//     twist  0..2186   corner orientations, base 3 over the first 7 corners
//     flip   0..2047   edge orientations, base 2 over the first 11 edges
//     slice  0..494    which 4 of the 12 edge slots hold the slice edges
//   phase 2 (solve inside G1):
//     cornerPerm 0..40319  permutation of the 8 corners
//     edgePerm   0..40319  permutation of the 8 U/D edges in their slots
//     slicePerm  0..23     permutation of the 4 slice edges in their slots
//
// Move tables give each coordinate after each of the 18 moves; pruning tables
// give, for two coordinates at a time, the exact distance to the solved pair
// under the phase's moves (breadth-first from the solved state), which the
// IDA* searches use as an admissible heuristic (the max of the two tables
// that share the slice coordinate). Everything is generated deterministically
// from lib/cube.mjs's move definitions; nothing is stored in the repository.

import { Cube, MOVES } from './cube.mjs';

export const N_TWIST = 2187;
export const N_FLIP = 2048;
export const N_SLICE = 495;
export const N_PERM8 = 40320;
export const N_SLICE_PERM = 24;

/** The moves allowed in phase 2: U, U2, U', D, D2, D', R2, F2, L2, B2. */
export const PHASE2_MOVES = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16];

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const CNK = [];
for (let n = 0; n <= 12; n++) {
  CNK.push([]);
  for (let k = 0; k <= 12; k++) {
    CNK[n].push(n < k || k < 0 ? 0 : k === 0 || k === n ? 1 : CNK[n - 1][k - 1] + CNK[n - 1][k]);
  }
}
const cnk = (n, k) => (n < 0 || k < 0 || k > n ? 0 : CNK[n][k]);

const isSliceEdge = (e) => e >= 8;

// ------------------------------------------------------------- coordinates

export function getTwist(cube) {
  let t = 0;
  for (let i = 0; i < 7; i++) t = t * 3 + cube.co[i];
  return t;
}

export function getFlip(cube) {
  let f = 0;
  for (let i = 0; i < 11; i++) f = f * 2 + cube.eo[i];
  return f;
}

/**
 * The slice coordinate: a rank of the set of slots holding slice edges,
 * numbered so the solved cube (slice edges in slots 8..11) is 0: it is the
 * complement of the slots' colex rank, which puts the solved set last.
 */
export function getSlice(cube) {
  const pos = [];
  for (let i = 0; i < 12; i++) if (isSliceEdge(cube.ep[i])) pos.push(i);
  const colex = cnk(pos[0], 1) + cnk(pos[1], 2) + cnk(pos[2], 3) + cnk(pos[3], 4);
  return N_SLICE - 1 - colex;
}

/** Factorial rank of a permutation of 0..n-1 held in arr[0..n-1]. */
function permRank(arr, n) {
  let rank = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (arr[j] < arr[i]) smaller++;
    rank += smaller * FACT[n - 1 - i];
  }
  return rank;
}

/** The permutation of 0..n-1 with the given factorial rank, written into out. */
function permUnrank(rank, n, out) {
  const avail = [];
  for (let i = 0; i < n; i++) avail.push(i);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const k = (rank / f) | 0;
    rank -= k * f;
    out[i] = avail.splice(k, 1)[0];
  }
  return out;
}

export function getCornerPerm(cube) {
  return permRank(cube.cp, 8);
}

/** Rank of the U/D edges' permutation; only defined when they fill slots 0..7. */
export function getUDEdgePerm(cube) {
  return permRank(cube.ep, 8);
}

/** Rank of the slice edges' order within their slots (slots scanned 0..11). */
export function getSlicePerm(cube) {
  const seq = [];
  for (let i = 0; i < 12; i++) if (isSliceEdge(cube.ep[i])) seq.push(cube.ep[i] - 8);
  return permRank(seq, 4);
}

// ------------------------------------------------------- representative cubes

function cubeWithTwist(twist) {
  const c = new Cube();
  let sum = 0;
  for (let i = 6; i >= 0; i--) {
    c.co[i] = twist % 3;
    sum += c.co[i];
    twist = (twist / 3) | 0;
  }
  c.co[7] = (3 - (sum % 3)) % 3;
  return c;
}

function cubeWithFlip(flip) {
  const c = new Cube();
  let sum = 0;
  for (let i = 10; i >= 0; i--) {
    c.eo[i] = flip % 2;
    sum += c.eo[i];
    flip = (flip / 2) | 0;
  }
  c.eo[11] = sum % 2;
  return c;
}

function cubeWithSlice(slice) {
  const c = new Cube();
  // Unrank the colex rank the coordinate counts down from (getSlice).
  const slots = [];
  let rest = N_SLICE - 1 - slice;
  for (let k = 4; k >= 1; k--) {
    let p = k - 1;
    while (cnk(p + 1, k) <= rest) p++;
    slots.push(p);
    rest -= cnk(p, k);
  }
  slots.reverse();
  let nextSlice = 8;
  let nextPlain = 0;
  for (let i = 0; i < 12; i++) c.ep[i] = slots.includes(i) ? nextSlice++ : nextPlain++;
  return c;
}

function cubeWithCornerPerm(rank) {
  const c = new Cube();
  permUnrank(rank, 8, c.cp);
  return c;
}

/** A G1 cube: U/D edges permuted by edgeRank, slice edges ordered by sliceRank. */
function cubeWithPhase2Edges(edgeRank, sliceRank) {
  const c = new Cube();
  permUnrank(edgeRank, 8, c.ep);
  const order = permUnrank(sliceRank, 4, []);
  for (let i = 0; i < 4; i++) c.ep[8 + i] = 8 + order[i];
  return c;
}

// ------------------------------------------------------------- table building

function buildMoveTable(size, representative, readCoord, moves) {
  const table = new Uint16Array(size * 18);
  for (let coord = 0; coord < size; coord++) {
    for (const m of moves) {
      table[coord * 18 + m] = readCoord(representative(coord).turn(m));
    }
  }
  return table;
}

/** Exact distances of (a, b) pairs from (0, 0) under the given moves, by BFS. */
function buildPruning(sizeA, sizeB, moveA, moveB, moves) {
  const table = new Uint8Array(sizeA * sizeB).fill(0xff);
  const queue = new Int32Array(sizeA * sizeB);
  let head = 0;
  let tail = 0;
  table[0] = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const state = queue[head++];
    const a = (state / sizeB) | 0;
    const b = state - a * sizeB;
    const dist = table[state] + 1;
    for (const m of moves) {
      const na = moveA[a * 18 + m];
      const nb = moveB[b * 18 + m];
      const next = na * sizeB + nb;
      if (table[next] === 0xff) {
        table[next] = dist;
        queue[tail++] = next;
      }
    }
  }
  return table;
}

const ALL_MOVES = Array.from({ length: 18 }, (_, i) => i);

let cache = null;

/** Builds (once) and returns every move and pruning table. */
export function tables() {
  if (cache !== null) return cache;
  const twistMove = buildMoveTable(N_TWIST, cubeWithTwist, getTwist, ALL_MOVES);
  const flipMove = buildMoveTable(N_FLIP, cubeWithFlip, getFlip, ALL_MOVES);
  const sliceMove = buildMoveTable(N_SLICE, cubeWithSlice, getSlice, ALL_MOVES);
  const cornerPermMove = buildMoveTable(N_PERM8, cubeWithCornerPerm, getCornerPerm, ALL_MOVES);
  const edgePermMove = buildMoveTable(N_PERM8, (r) => cubeWithPhase2Edges(r, 0), getUDEdgePerm, PHASE2_MOVES);
  const slicePermMove = buildMoveTable(N_SLICE_PERM, (r) => cubeWithPhase2Edges(0, r), getSlicePerm, PHASE2_MOVES);
  const pruneTwistSlice = buildPruning(N_TWIST, N_SLICE, twistMove, sliceMove, ALL_MOVES);
  const pruneFlipSlice = buildPruning(N_FLIP, N_SLICE, flipMove, sliceMove, ALL_MOVES);
  const pruneCornerSlice = buildPruning(N_PERM8, N_SLICE_PERM, cornerPermMove, slicePermMove, PHASE2_MOVES);
  const pruneEdgeSlice = buildPruning(N_PERM8, N_SLICE_PERM, edgePermMove, slicePermMove, PHASE2_MOVES);
  cache = {
    twistMove, flipMove, sliceMove, cornerPermMove, edgePermMove, slicePermMove,
    pruneTwistSlice, pruneFlipSlice, pruneCornerSlice, pruneEdgeSlice,
  };
  return cache;
}

/** Phase-1 lower bound of a cube in the coordinates (flip, twist, slice). */
export function phase1Bound(t, flip, twist, slice) {
  return Math.max(t.pruneTwistSlice[twist * N_SLICE + slice], t.pruneFlipSlice[flip * N_SLICE + slice]);
}

/** Phase-2 lower bound of a G1 cube in its phase-2 coordinates. */
export function phase2Bound(t, cornerPerm, edgePerm, slicePerm) {
  return Math.max(
    t.pruneCornerSlice[cornerPerm * N_SLICE_PERM + slicePerm],
    t.pruneEdgeSlice[edgePerm * N_SLICE_PERM + slicePerm],
  );
}
