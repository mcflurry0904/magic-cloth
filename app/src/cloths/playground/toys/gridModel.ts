import { createSeededRng } from '../../../void-kit/seededRng';

export type Direction = 'left' | 'right' | 'up' | 'down';
type Board = readonly number[];
type Slide = { from: number; to: number; value: number };
type Turn = { cells: Board; moves: number; score: number };
export type GridState = {
  seed: number;
  turn: Turn;
  previous?: Turn;
  best: number;
  bestMoves: number;
  animation?: { paths: Slide[]; merged: number[]; spawn: number };
};
export type GridAction = { type: 'swipe'; direction: Direction } | { type: 'undo' } | { type: 'restart' };

export function startGrid(seed: number): GridState {
  // The two horizontal pairs and the vertical pair give every opening a scoring move.
  const [a, b, c, d] = createSeededRng(seed).shuffle([2, 4, 8, 16]);
  const cells = [a, 0, a, c, 0, c, b, 0, 2, 0, b, 32, 0, d, d, 0];
  return { seed, turn: { cells, moves: 0, score: 0 }, best: 0, bestMoves: 0 };
}

export function blocked(cells: Board) {
  return cells.every((v, i) => v !== 0 && (i % 4 === 3 || cells[i + 1] !== v) && cells[i + 4] !== v);
}

// Number cells along each row/column from the leading edge of the swipe.
function index(direction: Direction, lane: number, slot: number) {
  switch (direction) {
    case 'left':
      return lane * 4 + slot;
    case 'right':
      return lane * 4 + 3 - slot;
    case 'up':
      return lane + slot * 4;
    case 'down':
      return lane + (3 - slot) * 4;
  }
}

export function collapse(cells: Board, direction: Direction) {
  const result: number[] = Array(16).fill(0);
  const paths: Slide[] = [];
  const merged: number[] = [];
  let gain = 0;
  for (let lane = 0; lane < 4; lane++) {
    const sources = [0, 1, 2, 3].map((n) => index(direction, lane, n)).filter((i) => cells[i]);
    let slot = 0;
    for (let i = 0; i < sources.length; i++) {
      const from = sources[i];
      const to = index(direction, lane, slot++);
      const value = cells[from];
      paths.push({ from, to, value });
      result[to] = value;
      // Consume both sources. The new tile cannot merge again in the same swipe.
      if (i + 1 < sources.length && cells[sources[i + 1]] === value) {
        paths.push({ from: sources[++i], to, value });
        merged.push(to);
        result[to] *= 2;
        gain += result[to];
      }
    }
  }
  return { result, paths, merged, gain };
}

export function playGrid(state: GridState, action: GridAction): GridState {
  const { seed, turn, best, bestMoves } = state;
  if (action.type === 'restart') return { ...startGrid(seed), best, bestMoves };
  if (action.type === 'undo') {
    return state.previous ? { seed, turn: state.previous, best, bestMoves } : state;
  }
  const { result, paths, merged, gain } = collapse(turn.cells, action.direction);
  if (paths.every((p) => p.from === p.to)) return state;
  const moves = turn.moves + 1;
  // Stateless per-turn draw: undo then repeat restores the exact spawn.
  const draw = createSeededRng(seed).fork(moves);
  const spawn = draw.pick(result.map((_, i) => i).filter((i) => !result[i]));
  result[spawn] = draw.nextBool(0.9) ? 2 : 4;
  const score = turn.score + gain;
  const improved = score > best || (score === best && moves < bestMoves);
  return {
    seed,
    turn: { cells: result, moves, score },
    previous: turn,
    best: improved ? score : best,
    bestMoves: improved ? moves : bestMoves,
    animation: { paths, merged, spawn },
  };
}
