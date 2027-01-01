import { layout, mount, nodes, touch } from '../__mocks__/mount';
import { themeFor } from '../src/cloths/playground/theme';
import { Grid2048 } from '../src/cloths/playground/toys/Grid2048';
import { Pads } from '../src/cloths/playground/toys/Pads';
import { Whack } from '../src/cloths/playground/toys/Whack';
import { freshRound } from '../src/cloths/playground/toys/whackModel';

const props = { seed: 42, width: 360, height: 640, theme: themeFor() };

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('Whack controller', () => {
  it('keeps the same touch target when a press-in replaces the gem before release', () => {
    const game = mount(() => Whack(props));
    const field = () => nodes(game.render()).find((n) => n.props.strike)!;
    const sockets = mount(() => {
      const current = field();
      return (current.type as any).type(current.props);
    });
    const gold = nodes(sockets.render()).find((n) => n.props.accessibilityLabel === '金星')!;
    expect(gold.props.pointerEvents).toBe('box-only');
    gold.props.onPressIn();
    const empty = nodes(sockets.render()).find((n) => n.type === gold.type && n.key === gold.key)!;
    expect(empty.props.accessibilityLabel).toBe('空位');
    sockets.unmount();
    game.unmount();
  });

  it('pauses the clock and waves while covered, then resumes and deals a distinct rematch', () => {
    let paused = false;
    const game = mount(() => Whack({ ...props, paused }));
    const field = () => nodes(game.render()).find((n) => n.props.strike)!.props;
    const seconds = () => nodes(game.render()).find((n) => n.props.children?.[1] === 's')!.props.children[0];
    field().strike(5);
    expect(seconds()).toBe(30);
    jest.advanceTimersByTime(1000);
    paused = true;
    const frozen = field();
    expect(seconds()).toBe(29);
    frozen.strike(5);
    jest.advanceTimersByTime(35000);
    expect(seconds()).toBe(29);
    expect(field().field).toBe(frozen.field);
    expect(field().response).toBe(frozen.response);
    paused = false;
    game.render();
    jest.advanceTimersByTime(29000);
    expect(seconds()).toBe(0);
    nodes(game.render())
      .find((n) => n.props.onPress)!
      .props.onPress();
    expect(field().field).toEqual(freshRound(42, 30, 1).field);
    expect(seconds()).toBe(30);
    expect(nodes(game.render()).some((n) => n.props.children === 30)).toBe(true);
    game.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('lays the bonus out beside the score label with room to shrink', () => {
    const game = mount(() => Whack(props));
    nodes(game.render())
      .find((n) => n.props.strike)!
      .props.strike(5);
    const header = nodes(game.render()).find((n) => n.props.children?.[0]?.props?.children === '得分')!;
    expect(header.props.style[0].flexDirection).toBe('row');
    const badge = header.props.children[1].props;
    expect(badge.children).toBe('+30');
    expect(badge.style[1].position).not.toBe('absolute');
    expect(badge.style[1].flexShrink).toBe(1);
    expect(badge.adjustsFontSizeToFit).toBe(true);
    game.unmount();
  });
});

describe('Pads responder', () => {
  function instrument(mode: string) {
    const ui = mount(() => Pads(props));
    const surface = () => nodes(ui.render()).find((n) => n.props.onLayout)!.props;
    const origin = () => nodes(ui.render()).find((n) => n.props.value?.waves)!.props.value.origin;
    nodes(ui.render())
      .find((n) => n.props.label === mode)!
      .props.onPress();
    surface().onLayout(layout(250, 300));
    return { ui, surface, origin };
  }

  it('uses measured key hits for scan taps and sweeps until the next automatic beat', () => {
    const { ui, surface, origin } = instrument('扫频');
    expect(origin()).toBe(15);
    surface().onResponderGrant(touch(8, 9));
    expect(origin()).toBe(0);
    surface().onResponderMove(touch(249, 299));
    expect(origin()).toBe(29);
    surface().onResponderRelease();
    jest.advanceTimersByTime(260);
    expect(origin()).toBe(16);
    surface().onLayout(layout(500, 600));
    surface().onResponderGrant(touch(249, 299));
    expect(origin()).toBe(12);
    ui.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('keeps a popped pit stationary when pressed again', () => {
    const { ui, surface } = instrument('泡泡');
    surface().onResponderGrant(touch(20, 20));
    surface().onResponderRelease();
    surface().onResponderGrant(touch(20, 20));
    const pit = nodes(ui.render()).find((n) => n.props.index === 0)!;
    expect(pit.props).toMatchObject({ held: true, lit: false, bubble: true });
    const Keycap = (pit.type as any).type; // unwrap React.memo without rendering the other keys
    const key = mount(() => Keycap(pit.props));
    const face = nodes(key.render()).find((n) => n.props.style?.[1]?.marginBottom === 0)!;
    expect(face.props.style[1].transform).toBeUndefined();
    key.unmount();
    ui.unmount();
  });

  it('pauses scan beats and ignores touches while paused, then resumes cleanly', () => {
    let paused = false;
    const ui = mount(() => Pads({ ...props, paused }));
    const surface = () => nodes(ui.render()).find((n) => n.props.onLayout)!.props;
    const origin = () => nodes(ui.render()).find((n) => n.props.value?.waves)!.props.value.origin;
    nodes(ui.render())
      .find((n) => n.props.label === '扫频')!
      .props.onPress();
    surface().onLayout(layout(250, 300));
    expect(origin()).toBe(15);
    jest.advanceTimersByTime(260);
    expect(origin()).toBe(16);

    paused = true;
    ui.render();
    surface().onResponderGrant(touch(8, 9));
    expect(origin()).toBe(16);
    jest.advanceTimersByTime(2600);
    expect(origin()).toBe(16);

    paused = false;
    ui.render();
    jest.advanceTimersByTime(260);
    expect(origin()).toBe(17);
    ui.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});

it.each([320, 367.5])('keeps the four grid margins symmetric at width %s', (width) => {
  const ui = mount(() => Grid2048({ ...props, width }));
  const board = nodes(ui.render()).find((n) => n.props.side)!;
  const Board = board.type as (props: unknown) => React.ReactElement;
  const content = mount(() => Board(board.props));
  const cells = nodes(content.render()).filter((n) => n.props.style?.[2]?.width);
  expect(cells).toHaveLength(16);
  const { left, top } = cells[0].props.style[0];
  const [last, , size] = cells[15].props.style;
  expect(left).toBeCloseTo(top);
  expect(board.props.side - last.left - size.width).toBeCloseTo(left);
  expect(board.props.side - last.top - size.height).toBeCloseTo(top);
  content.unmount();
  ui.unmount();
});
