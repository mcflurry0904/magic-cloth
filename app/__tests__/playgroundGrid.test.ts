import { gridControls } from '../src/cloths/playground/toys/Grid2048';
import {
  blocked,
  collapse,
  playGrid,
  startGrid,
  type Direction,
} from '../src/cloths/playground/toys/gridModel';

const touch = (pageX: number, pageY: number) => ({ nativeEvent: { pageX, pageY } });
const swipe = (direction: Direction) => ({ type: 'swipe' as const, direction });

describe('数字熔炉', () => {
  it('opens a repeatable, playable layout with a merge in each direction', () => {
    const game = startGrid(42);
    expect(game).toEqual(startGrid(42));
    expect(game).not.toEqual(startGrid(43));
    for (const direction of ['left', 'right', 'up', 'down'] as const) {
      expect(playGrid(game, swipe(direction)).turn.score).toBeGreaterThan(0);
    }
  });

  it('consumes every source once and never chain-merges a new tile', () => {
    const board = [2, 2, 2, 2, 4, 0, 4, 8, 0, 0, 8, 8, 4, 4, 4, 0];
    const move = collapse(board, 'left');
    expect(move.result).toEqual([4, 4, 0, 0, 8, 8, 0, 0, 16, 0, 0, 0, 8, 4, 0, 0]);
    expect(move.merged).toEqual([0, 1, 4, 8, 12]);
    expect(move.gain).toBe(40);
    expect(move.paths.map((p) => p.from)).toEqual([0, 1, 2, 3, 4, 6, 7, 10, 11, 12, 13, 14]);
    expect(collapse(board, 'right').result.slice(12)).toEqual([0, 0, 4, 8]);
  });

  it('uses the actual responder for consecutive swipes, with no animation unlock delay', () => {
    let state = startGrid(42);
    const controls = gridControls((action) => {
      state = playGrid(state, action);
    }, jest.fn());
    const points = [
      [-210, 8],
      [2, -250],
      [230, -14],
      [6, 220],
    ];
    points.forEach(([dx, dy], i) => {
      controls.onResponderGrant(touch(200, 200));
      controls.onResponderMove(touch(200 + dx / 2, 200 + dy / 2));
      controls.onResponderRelease(touch(200 + dx, 200 + dy));
      expect(state.turn.moves).toBe(i + 1);
      expect(state.turn.score).toBe([20, 60, 60, 60][i]);
    });
    expect(state.turn.cells).toEqual([0, 0, 0, 2, 2, 0, 0, 32, 0, 4, 32, 16, 8, 2, 2, 2]);
    expect(state.bestMoves).toBe(2);
  });

  it('releases a cancelled drag, ignores taps and tolerates duplicate end events', () => {
    const dispatch = jest.fn(),
      lean = jest.fn();
    const controls = gridControls(dispatch, lean);
    controls.onResponderGrant(touch(50, 50));
    controls.onResponderMove(touch(-900, 300));
    expect(lean).toHaveBeenLastCalledWith(-7, 7);
    controls.onResponderTerminate();
    expect(lean).toHaveBeenLastCalledWith(0, 0);
    controls.onResponderRelease(touch(500, 300));
    controls.onResponderGrant(touch(80, 100));
    controls.onResponderRelease(touch(85, 102));
    expect(dispatch).not.toHaveBeenCalled();
    controls.onResponderGrant(touch(50, 50));
    controls.onResponderRelease(touch(50, -10));
    controls.onResponderRelease(touch(50, -20));
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(swipe('up'));
  });

  it('undo restores one turn including its spawn stream, while a fresh session clears the record', () => {
    const first = playGrid(startGrid(42), swipe('left'));
    const second = playGrid(first, swipe('up'));
    const reverted = playGrid(second, { type: 'undo' });
    expect(reverted.turn).toEqual(first.turn);
    expect(playGrid(reverted, { type: 'undo' })).toBe(reverted);
    expect(playGrid(reverted, swipe('up'))).toEqual(second);
    const fresh = startGrid(42);
    expect(playGrid(second, { type: 'restart' })).toEqual({ ...fresh, best: 60, bestMoves: 2 });
    expect(fresh.best).toBe(0);
  });

  it('recognizes dead ends without treating adjacent row boundaries as neighbors', () => {
    const cells = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
    expect(blocked(cells)).toBe(true);
    const initial = startGrid(42);
    const full = { ...initial, turn: { ...initial.turn, cells } };
    expect(playGrid(full, swipe('down'))).toBe(full);
    const gap = [...cells.slice(0, -1), 0];
    expect(blocked(gap)).toBe(false);
    expect(blocked([...gap.slice(0, -1), 4])).toBe(false);
    const packed = { ...full, turn: { ...full.turn, cells: gap } };
    expect(playGrid(packed, swipe('left'))).toBe(packed);
  });

  it('keeps a 2048 tile playable and only spawns in empty slots', () => {
    const initial = startGrid(42);
    const cells = [1024, 1024, ...Array(14).fill(0)];
    const result = playGrid({ ...initial, turn: { ...initial.turn, cells } }, swipe('right'));
    expect(result.turn.cells[3]).toBe(2048);
    expect(result.turn.score).toBe(2048);
    expect(result.turn.cells.filter(Boolean)).toHaveLength(2);
    expect(blocked(result.turn.cells)).toBe(false);
  });
});
