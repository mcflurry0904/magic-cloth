import type React from 'react';
import { layout, mount, nodes, touch } from '../__mocks__/mount';
import { themes } from '../src/cloths/playground/theme';
import { Cards } from '../src/cloths/playground/toys/Cards';
import { Fidget } from '../src/cloths/playground/toys/Fidget';
import { defaults, radius } from '../src/cloths/playground/toys/fidgetModel';

const props = { width: 360, height: 590, seed: 42, theme: themes[0] };
type Element = React.ReactElement<any>;
function renderChild({ type, props }: Element) {
  return (type as (props: any) => Element)(props);
}

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('poster stack', () => {
  function setup() {
    const cards = mount(() => Cards(props));
    const stack = mount(() => renderChild(cards.render()));
    const area = () => nodes(stack.render()).find((n) => n.props.onResponderGrant)!.props;
    const buttons = () => nodes(stack.render()).filter((n) => n.props.accessibilityRole === 'button');
    const layers = () => area().children as Element[];
    area().onLayout(layout(320, 400));
    return { cards, stack, area, buttons, layers };
  }

  it('retains stack, controls and poster keys when the second print moves to the top', () => {
    const { cards, area, buttons, layers } = setup();
    const first = cards.render();
    const controls = buttons();
    const back = layers()[1];
    const poster = back.props.children[0];
    expect(poster.props).toMatchObject({ id: 2, width: 320 * 0.915, height: 380 });
    controls[2].props.onPress();
    jest.advanceTimersByTime(350);
    const next = cards.render();
    expect(next.key).toBe(first.key);
    expect(next.type).toBe(first.type);
    expect(next.props.deck.cursor).toBe(1);
    expect(buttons().map((b) => b.key)).toEqual(controls.map((b) => b.key));
    const front = layers()[2];
    expect(front.key).toBe(String(poster.props.id));
    expect(front.key).toBe(back.key);
    expect(front.props.children[0].key).toBe(poster.key);
    expect(front.props.children[0].type).toBe(poster.type);
    expect(front.props.children[0].props).toEqual(poster.props);
    area().onLayout(layout(300, 180));
    expect(layers()[2].props.children[0].props.height).toBe(171);
  });

  it('counts each rapid vote and interrupting swipe once, resetting the live transforms', () => {
    const { cards, area, buttons, layers } = setup();
    const [pass, save, like] = buttons();
    pass.props.onPress();
    jest.advanceTimersByTime(180);
    save.props.onPress();
    like.props.onPress();
    expect(cards.render().props.deck.cursor).toBe(2);
    expect(area().onStartShouldSetResponder()).toBe(true);
    area().onResponderGrant(touch(200, 100));
    expect(cards.render().props.deck.cursor).toBe(3);
    area().onResponderRelease(touch(30, 100, 90));
    area().onResponderGrant(touch(200, 300));
    area().onResponderRelease(touch(200, 100, 100));
    jest.runAllTimers();
    expect(cards.render().props.deck).toMatchObject({ cursor: 5, votes: { pass: 2, save: 2, like: 1 } });
    const [x, y, scale] = layers()[2].props.style.transform;
    expect(x.translateX.__getValue()).toBe(0);
    expect(y.translateY.__getValue()).toBe(0);
    expect(scale.scale.__getValue()).toBe(1);
    expect(layers()[1].props.style.transform[0].translateY.parent.__getValue()).toBe(0);
  });

  it('does not commit cancelled drags or flights after leaving the toy', () => {
    const { cards, stack, area, buttons } = setup();
    area().onResponderGrant(touch(40, 150));
    area().onResponderMove(touch(200, 150, 80));
    area().onResponderTerminate();
    buttons()[0].props.onPress();
    stack.unmount();
    jest.runAllTimers();
    expect(cards.render().props.deck.cursor).toBe(0);
  });
});

describe('pinball controls', () => {
  const original = {
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
  };
  beforeEach(() => {
    Object.assign(globalThis, {
      requestAnimationFrame: (cb: (time: number) => void) => setTimeout(() => cb(Date.now()), 16),
      cancelAnimationFrame: clearTimeout,
    });
  });
  afterEach(() => {
    Object.assign(globalThis, original);
  });

  function setup() {
    const toy = mount(() => Fidget(props));
    const parts = () => nodes(toy.render()).map((n) => n.props);
    const tableNode = () => nodes(toy.render()).find((n) => n.props.controls)!;
    const table = mount(() => renderChild(tableNode()));
    const measure = (w: number, h: number) =>
      nodes(table.render())
        .find((n) => n.props.onLayout)!
        .props.onLayout(layout(w, h));
    const layer = () => nodes(table.render()).find((n) => n.props.track)!;
    const marbles = () => layer().props;
    const positions = () => {
      const { type, props } = layer();
      const children = nodes((type as any).type(props));
      return children.map((n) => n.props.style).filter(Boolean);
    };
    measure(300, 180);
    return { toy, parts, table, tableNode, measure, marbles, positions };
  }

  it.each(['反向', '强弹', '重力', '角度', '推力'])('docks at the guide after adjusting %s', (name) => {
    const { table, parts, tableNode, marbles, positions } = setup();
    table.render().props.onPress();
    table.render();
    expect(marbles()).toMatchObject({ rolling: true, aim: null });
    expect(positions().filter((s) => s.transform)).toHaveLength(7);
    jest.advanceTimersByTime(9500);
    expect(marbles()).toMatchObject({ rolling: false, aim: null });
    if (name === '角度')
      parts()
        .find((p) => p.angle !== undefined)
        .change(70);
    else if (name === '推力')
      parts()
        .find((p) => p.power !== undefined)
        .change(20);
    else
      parts()
        .find((p) => p.label === name)
        .flip();
    const x = name === '反向' ? 91 : 9;
    expect(marbles()).toMatchObject({ rolling: false, scale: 3, aim: { x, y: 60 - radius } });
    const styles = positions();
    expect(styles.filter((s) => s.width === 5)).toHaveLength(7);
    expect(styles.filter((s) => s.transform).map((s) => s.transform)).toEqual([
      [{ translateX: x * 3 }, { translateY: (60 - radius) * 3 }],
    ]);
    expect(tableNode().props.serial).toBe(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('animates the same seven positions between renders and cancels motion on resize', () => {
    const { table, marbles, measure, parts } = setup();
    table.render().props.onPress();
    table.render();
    const { track } = marbles();
    expect(track).toHaveLength(7);
    const x = track[0].x.__getValue();
    jest.advanceTimersByTime(144);
    expect(track[0].x.__getValue()).toBeGreaterThan(x);
    expect(track[6].x.__getValue()).toBeLessThan(track[0].x.__getValue());
    parts()
      .find((p) => p.label === '反向')
      .flip();
    expect(marbles().track).toBe(track);
    expect(marbles()).toMatchObject({ rolling: true, aim: null });
    measure(200, 160);
    table.render();
    expect(marbles()).toMatchObject({ rolling: false, scale: 2, aim: { x: 91, y: 80 - radius } });
    expect(jest.getTimerCount()).toBe(0);
  });

  it('re-anchors the dial when crossing its dead zone from either side', () => {
    const { toy } = setup();
    const dial = () => nodes(toy.render()).find((n) => n.props.diameter)!;
    const wheel = mount(() => renderChild(dial()));
    const { onResponderGrant, onResponderMove, onResponderRelease } = wheel.render().props;
    const c = dial().props.diameter / 2;
    onResponderGrant(touch(c, c));
    onResponderMove(touch(0, c));
    onResponderMove(touch(c * 1.27, c));
    onResponderMove(touch(2 * c, c));
    expect(dial().props.angle).toBe(defaults.angle);
    onResponderMove(touch(c, 2 * c));
    expect(dial().props.angle).toBeCloseTo(defaults.angle + (14 * Math.PI) / 2);
    onResponderRelease();
    onResponderMove(touch(c, 0));
    expect(dial().props.angle).toBeCloseTo(defaults.angle + (14 * Math.PI) / 2);
  });

  it('pauses the marble physics loop mid-flight and resumes from the frozen state', () => {
    let paused = false;
    const toy = mount(() => Fidget({ ...props, paused }));
    const tableNode = () => nodes(toy.render()).find((n) => n.props.controls)!;
    const table = mount(() => renderChild(tableNode()));
    nodes(table.render())
      .find((n) => n.props.onLayout)!
      .props.onLayout(layout(300, 180));
    const marbles = () => nodes(table.render()).find((n) => n.props.track)!.props;

    table.render().props.onPress();
    table.render();
    expect(marbles().rolling).toBe(true);
    jest.advanceTimersByTime(144);
    const frozenX = marbles().track[0].x.__getValue();
    expect(frozenX).toBeGreaterThan(9 * 3);

    paused = true;
    table.render();
    expect(jest.getTimerCount()).toBe(0);
    jest.advanceTimersByTime(5000);
    expect(marbles().rolling).toBe(true);
    expect(marbles().track[0].x.__getValue()).toBe(frozenX);

    paused = false;
    table.render();
    jest.advanceTimersByTime(9500);
    expect(marbles().rolling).toBe(false);
    table.unmount();
    toy.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});
