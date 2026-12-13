// Cubie model of the 3x3x3 cube for rubiks-cube-solver-01.
//
// A cube is four arrays: cp/co hold the permutation and twist of the eight
// corners, ep/eo the permutation and flip of the twelve edges. Corner order is
// URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB; edge order is UR, UF, UL, UB, DR,
// DF, DL, DB, FR, FL, BL, BR (the order the competition's facelet net uses).
// A move is a number 0..17: face * 3 + power, faces in the order U, R, F, D,
// L, B and powers 0 (quarter turn clockwise), 1 (half), 2 (counter-quarter).
// Multiplication follows the usual cubie convention: (a * b) is the cube you
// get by doing a's turns first and then b's, read off position by position.

export const FACES = 'URFDLB';

export const CORNERS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// The six clockwise quarter turns as cubie permutations with orientation
// deltas: entry [i] says which cubie sits at position i after the turn, and
// how much its orientation grew. This is the definition of the cube's moves;
// every other table in the entry is derived from these at run time.
const QUARTER = [
  // U
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // R
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // F
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  // D
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // L
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // B
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

/** The 18 moves: MOVES[m] is the cubie turn for move number m. */
export const MOVES = [];
for (let face = 0; face < 6; face++) {
  let cur = null;
  for (let power = 0; power < 3; power++) {
    cur = cur === null ? QUARTER[face] : multiplyCubie(cur, QUARTER[face]);
    MOVES.push(cur);
  }
}

/** The product a * b of two cubie turns (plain {cp, co, ep, eo} objects). */
export function multiplyCubie(a, b) {
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[i] = a.cp[b.cp[i]];
    co[i] = (a.co[b.cp[i]] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = a.ep[b.ep[i]];
    eo[i] = (a.eo[b.ep[i]] + b.eo[i]) % 2;
  }
  return { cp, co, ep, eo };
}

/** A cube in cubie form. */
export class Cube {
  constructor(cp, co, ep, eo) {
    this.cp = cp ? cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = co ? co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = ep ? ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = eo ? eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  clone() {
    return new Cube(this.cp, this.co, this.ep, this.eo);
  }

  /** this := this * m, for a cubie turn m. Returns this. */
  multiply(m) {
    const { cp, co, ep, eo } = multiplyCubie(this, m);
    this.cp = cp;
    this.co = co;
    this.ep = ep;
    this.eo = eo;
    return this;
  }

  /** Applies move number m. Returns this. */
  turn(m) {
    return this.multiply(MOVES[m]);
  }

  /** Applies a list of move numbers. Returns this. */
  apply(moves) {
    for (const m of moves) this.turn(m);
    return this;
  }

  /** The inverse cube: the turns that undo this one. */
  inverse() {
    const inv = new Cube();
    for (let i = 0; i < 8; i++) inv.cp[this.cp[i]] = i;
    for (let i = 0; i < 8; i++) inv.co[i] = (3 - this.co[inv.cp[i]]) % 3;
    for (let i = 0; i < 12; i++) inv.ep[this.ep[i]] = i;
    for (let i = 0; i < 12; i++) inv.eo[i] = this.eo[inv.ep[i]];
    return inv;
  }

  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  equals(other) {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== other.cp[i] || this.co[i] !== other.co[i]) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== other.ep[i] || this.eo[i] !== other.eo[i]) return false;
    return true;
  }

  /** The 54-letter facelet string of this cube (the net in the task's header). */
  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) {
      for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNERS[this.cp[i]][n];
    }
    for (let i = 0; i < 12; i++) {
      for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGES[this.ep[i]][n];
    }
    return out.join('');
  }

  /** The cube a facelet string names, or null when it names no reachable cube. */
  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const cube = new Cube();
    const seenC = new Set();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const want = s[CORNER_FACELET[i][ori]] + s[CORNER_FACELET[i][(ori + 1) % 3]] + s[CORNER_FACELET[i][(ori + 2) % 3]];
      const j = CORNERS.indexOf(want);
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j);
      cube.cp[i] = j;
      cube.co[i] = ori;
    }
    const seenE = new Set();
    for (let i = 0; i < 12; i++) {
      const a = s[EDGE_FACELET[i][0]];
      const b = s[EDGE_FACELET[i][1]];
      let j = EDGES.indexOf(a + b);
      let o = 0;
      if (j < 0) {
        j = EDGES.indexOf(b + a);
        o = 1;
      }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j);
      cube.ep[i] = j;
      cube.eo[i] = o;
    }
    return cube.toFacelets() === s ? cube : null;
  }
}

// Facelet indices of each cubie's stickers, in the net's order: for a corner,
// the U/D-face sticker first, then the two side stickers clockwise; for an
// edge, the U/D or F/B reference sticker first. Face base offsets are
// U 0, R 9, F 18, D 27, L 36, B 45, nine facelets each, row by row.
const CORNER_FACELET = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_FACELET = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];

/** The name of move number m: U, U2, U', R, ... */
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

/** The move number that undoes move m. */
export const inverseMove = (m) => (m - (m % 3)) + [2, 1, 0][m % 3];

/** Parses a move string into move numbers, or null on a token that is no move. */
export function parseMoves(text) {
  const out = [];
  for (const tok of text.split(/\s+/)) {
    if (tok === '') continue;
    const hit = /^([URFDLB])([2']?)$/.exec(tok);
    if (hit === null) return null;
    out.push(FACES.indexOf(hit[1]) * 3 + (hit[2] === '' ? 0 : hit[2] === '2' ? 1 : 2));
  }
  return out;
}

/**
 * Merges neighbouring turns of one face in a move list (U U2 -> U', U U' ->
 * nothing, ...), repeating until no neighbours share a face. The result turns
 * the cube exactly as the input did and is never longer.
 */
export function mergeMoves(moves) {
  const out = [];
  for (const m of moves) {
    out.push(m);
    let again = true;
    while (again) {
      again = false;
      const n = out.length;
      if (n >= 2 && ((out[n - 1] / 3) | 0) === ((out[n - 2] / 3) | 0)) {
        const total = (out[n - 2] % 3 + 1) + (out[n - 1] % 3 + 1); // quarter turns, 2..6
        const face = ((out[n - 2] / 3) | 0) * 3;
        out.length = n - 2;
        if (total % 4 !== 0) out.push(face + (total % 4) - 1);
        again = true;
      }
    }
  }
  return out;
}
