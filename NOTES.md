# Approach

A two-phase solver (Kociemba's algorithm) built to beat the house baseline,
which takes cubejs's first solution of at most 22 moves. Three ideas do the
work:

1. **Optimize, don't stop at the first solution.** The driver enumerates
   phase-1 paths into G1 = <U, D, R2, F2, L2, B2> by growing length and lets
   each finish with an optimal phase-2 search under the best total so far,
   until a fixed node budget is spent. Phase-1 prefixes ending on a phase-2
   move are skipped: that move can open phase 2 from the shorter prefix.
2. **Several views, one budget.** The cube is attacked as itself, under two
   whole-cube rotations that re-aim the G1 axis (derived from facelet
   geometry in lib/rotate.mjs), and as its inverse — six views sharing one
   best length, each with one contiguous slice of the budget. (Restarting a
   view in small rounds was measured to be much weaker: it keeps repaying
   the cost of reaching the deep phase-1 levels.)
3. **Determinism by work, not time.** The budget counts search nodes
   (12,000,000 per cube), never the clock, so repeated executions write
   byte-identical solutions.

All lookup tables (coordinate move tables; BFS pruning tables over
twist/slice, flip/slice, corner/slice-permutation and edge/slice-permutation)
are generated at start-up from the cubie move definitions in about two
seconds; the repository ships no table data.

Measured on this machine (Node 24, shared CPU):

- Practice set: **700,906** against the baseline's **585,405** (solutions of
  16–20 moves against the baseline's 20–22); a full execution takes about
  7.5 s of the 60 s wall, tables included, and two executions agree byte
  for byte.
- 240 fresh scrambles drawn by the kit's generator: every one solved,
  lengths 12–21 (mean 18.6, median 19), worst single cube 0.71 s — an
  implied set score around 725,000.
