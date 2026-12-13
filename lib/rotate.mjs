// Whole-cube rotations, used to give the two-phase search several views of a
// cube: the algorithm treats the U/D axis specially, so re-aiming that axis
// along the cube's F/B or R/L line (and solving the inverse cube) finds
// different, often shorter, solutions of the same cube.
//
// A rotation is derived from 3D geometry, not from a hand-written permutation:
// every facelet has a position and an outward normal on the unit cube (the
// net's layout: each face read as seen from outside, U up for the side faces,
// F at the bottom of U's picture and at the top of D's). Rotating the cube
// moves each facelet to the slot whose position and normal are the rotated
// ones, and renames its letter to the face its normal lands on, so the
// rotated string is again a legal facelet string whose centres sit at home.

import { FACES } from './cube.mjs';

// Per face: [normal, up, right] as seen looking at the face from outside.
const GEO = [
  [[0, 1, 0], [0, 0, -1], [1, 0, 0]], // U
  [[1, 0, 0], [0, 1, 0], [0, 0, -1]], // R
  [[0, 0, 1], [0, 1, 0], [1, 0, 0]], // F
  [[0, -1, 0], [0, 0, 1], [1, 0, 0]], // D
  [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], // L
  [[0, 0, -1], [0, 1, 0], [-1, 0, 0]], // B
];

const POS = new Array(54);
const NORMAL = new Array(54);
for (let face = 0; face < 6; face++) {
  const [n, up, right] = GEO[face];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const i = face * 9 + r * 3 + c;
      POS[i] = [
        n[0] + (c - 1) * right[0] + (1 - r) * up[0],
        n[1] + (c - 1) * right[1] + (1 - r) * up[1],
        n[2] + (c - 1) * right[2] + (1 - r) * up[2],
      ];
      NORMAL[i] = n;
    }
  }
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sameVec = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/**
 * Builds a view from a rotation of 3D vectors. The view maps a facelet string
 * to the rotated cube's string, and maps a solution found in the rotated
 * frame back to moves of the original cube.
 */
function makeView(rotate) {
  const perm = new Array(54);
  const faceAfter = new Array(6);
  for (let f = 0; f < 6; f++) {
    const n = rotate(GEO[f][0]);
    faceAfter[f] = GEO.findIndex((g) => sameVec(g[0], n));
  }
  for (let i = 0; i < 54; i++) {
    const p = rotate(POS[i]);
    const n = rotate(NORMAL[i]);
    const face = GEO.findIndex((g) => sameVec(g[0], n));
    const [gn, up, right] = GEO[face];
    const rel = [p[0] - gn[0], p[1] - gn[1], p[2] - gn[2]];
    const c = dot(rel, right) + 1;
    const r = 1 - dot(rel, up);
    perm[i] = face * 9 + r * 3 + c;
  }
  const faceBack = new Array(6);
  for (let f = 0; f < 6; f++) faceBack[faceAfter[f]] = f;
  return {
    /** The rotated cube's facelet string. */
    apply(s) {
      const out = new Array(54);
      for (let i = 0; i < 54; i++) out[perm[i]] = FACES[faceAfter[FACES.indexOf(s[i])]];
      return out.join('');
    },
    /** A move of the rotated frame, as the move of the original cube. */
    moveBack(m) {
      return faceBack[(m / 3) | 0] * 3 + (m % 3);
    },
  };
}

/** Quarter turn about the R/L axis that brings B to U. */
export const VIEW_B_UP = makeView(([x, y, z]) => [x, -z, y]);
/** Quarter turn about the F/B axis that brings R to U. */
export const VIEW_R_UP = makeView(([x, y, z]) => [-y, x, z]);
