# Two-Phase Rubik's Cube Solver

A from-scratch implementation of Kociemba's two-phase algorithm in dependency-free JavaScript (Node), built for a make.fun contest against a house baseline (cubejs's first solution, ≤22 moves).

## Results

- Practice set: **700,906** vs baseline **585,405** (+19.7%) — solutions of 16–20 moves vs the baseline's 20–22.
- 240 fresh scrambles: all solved, lengths 12–21 (mean 18.6), worst single cube 0.71 s.
- **Deterministic**: the search budget counts nodes (12,000,000 per cube), never the clock — repeated runs are byte-identical.

## How it works

1. **Optimize, don't stop at the first solution.** Phase-1 paths into G1 = ⟨U, D, R2, F2, L2, B2⟩ are enumerated by growing length; each gets an optimal phase-2 finish under the best total so far, until the node budget is spent.
2. **Several views, one budget.** The cube is attacked as itself, under two whole-cube rotations that re-aim the G1 axis, and as its inverse — six views sharing one best length, each with one contiguous budget slice.
3. **Tables generated at start-up.** All coordinate move tables and BFS pruning tables are derived from the cubie definitions in ~2 s; the repo ships no table data.

See `NOTES.md` for the full write-up.

## Layout

- `lib/cube.mjs` — cubie model and move definitions
- `lib/tables.mjs` — coordinate/pruning table generation
- `lib/solver.mjs` — two-phase search with the optimizing multi-view driver
- `lib/rotate.mjs` — whole-cube rotations for alternate views

## License

MIT
