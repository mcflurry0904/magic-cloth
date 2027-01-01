import { mount, nodes, touch, layout } from '../__mocks__/mount';
import { themes } from '../src/cloths/playground/theme';
import { Canvas } from '../src/cloths/playground/toys/Canvas';
import { Bloom } from '../src/cloths/playground/toys/Bloom';
import type { Stroke } from '../src/cloths/playground/toys/paint';

const props = { width: 400, height: 720, seed: 42, theme: themes[0] };

function studio(component: typeof Canvas) {
  const ui = mount(() => component(props));
  const all = () => nodes(ui.render());
  const field = () => all().find((item) => item.props.onResponderGrant)!.props;
  field().onLayout(layout(300, 160));
  return {
    ...ui,
    all,
    field,
    press: (label: string) =>
      all()
        .find((item) => item.props.label === label)!
        .props.onPress(),
    lines: () => all().filter((item) => item.props.stroke),
    rings: () => all().filter((item) => item.props.petal),
    angle: () =>
      all()
        .map((item) => item.props.style?.[1]?.transform?.[0]?.rotate?.parent)
        .find(Boolean),
  };
}

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('charges on the real timer and flicks across a short measured canvas', () => {
  const ui = studio(Canvas);
  const area = ui.field();
  area.onResponderGrant(touch(160, 160, 50));
  jest.advanceTimersByTime(800);
  area.onResponderRelease(touch(330, 190, 870));
  const stroke: Stroke = ui.lines()[0].props.stroke;
  expect(stroke.points[0].width).toBeGreaterThan(80);
  expect(stroke.points.at(-1)).toMatchObject({ x: 300, y: 160, width: 40 });
  expect(jest.getTimerCount()).toBe(0);
  ui.unmount();
});

it('retains keyed stroke references through eviction and never reuses undone ids', () => {
  const ui = studio(Canvas);
  const area = ui.field();
  function dot() {
    area.onResponderGrant(touch(20, 20));
    area.onResponderRelease(touch(20, 20));
  }
  for (let i = 0; i < 24; i++) dot();
  const saved = ui.lines()[1];
  dot();
  const [first] = ui.lines();
  expect(first.props.stroke).toBe(saved.props.stroke);
  expect(first.key).toBe(saved.key);
  expect(first.key).toBe(String(first.props.stroke.id));
  ui.press('撤销');
  dot();
  expect(ui.lines().at(-1)?.props.stroke.id).toBe(26);
  ui.unmount();
});

it('keeps a measured bloom under the finger through an asynchronous stop and immediate release', () => {
  const ui = studio(Bloom);
  const area = ui.field();
  const turn = ui.angle();
  area.onResponderGrant(touch(150, 20));
  area.onResponderRelease();
  let read!: (degrees: number) => void;
  jest.spyOn(turn, 'stopAnimation').mockImplementationOnce((done) => {
    turn.animation.stop();
    read = done as typeof read;
  });
  area.onResponderGrant(touch(210, 80, 80));
  area.onResponderRelease();
  read(17);
  const latest = ui.rings().at(-1)!.props;
  expect(latest.span).toBeCloseTo(160 * 0.427);
  expect(latest.petal.angle + turn.__getValue()).toBeCloseTo(90);
  expect(turn.__getValue()).toBe(17);
  jest.advanceTimersByTime(960);
  expect(turn.__getValue()).toBe(53);
  for (let i = 0; i < 10; i++) {
    area.onResponderGrant(touch(150, 20));
    area.onResponderRelease();
    jest.advanceTimersByTime(960);
  }
  expect(turn.__getValue()).toBe(53);
  ui.unmount();
});

it('drops interrupted bloom samples delivered after clear', () => {
  const ui = studio(Bloom);
  const turn = ui.angle();
  ui.press('羽片');
  let read!: (degrees: number) => void;
  jest.spyOn(turn, 'stopAnimation').mockImplementationOnce((done) => {
    read = done as typeof read;
  });
  ui.field().onResponderGrant(touch(200, 80));
  ui.press('清空');
  read(14);
  expect(ui.rings()).toHaveLength(0);
  expect(turn.__getValue()).toBe(0);
  ui.unmount();
});

it.each(['花瓣', '羽片', '珍珠'])('applies %s to every ring and the next bloom imprint', (label) => {
  const ui = studio(Bloom);
  ui.press(label);
  const area = ui.field();
  area.onResponderGrant(touch(200, 80));
  area.onResponderMove(touch(140, 40, 20));
  area.onResponderRelease();
  expect(ui.rings().map((item) => item.props.petal.form)).toEqual(
    Array(6).fill(['花瓣', '羽片', '珍珠'].indexOf(label)),
  );
  ui.unmount();
});

it('pauses and resumes canvas replay and ignores new strokes while paused', () => {
  let paused = false;
  const ui = mount(() => Canvas({ ...props, paused }));
  const all = () => nodes(ui.render());
  const field = () => all().find((item) => item.props.onResponderGrant)!.props;
  const labelText = () =>
    all().find((item) => typeof item.props.children === 'string' && /^(试一笔|回放中|笔迹)/.test(item.props.children))!
      .props.children;
  field().onLayout(layout(300, 160));

  field().onResponderGrant(touch(20, 20, 0));
  field().onResponderMove(touch(200, 100, 120));
  field().onResponderRelease(touch(200, 100, 120));
  expect(labelText()).toBe('笔迹 01');

  all()
    .find((item) => item.props.label === '▶  重放')!
    .props.onPress();
  expect(labelText()).toBe('回放中');

  paused = true;
  ui.render();
  field().onResponderGrant(touch(40, 40, 200));
  expect(all().filter((item) => item.props.stroke)).toHaveLength(0);
  jest.advanceTimersByTime(5000);
  expect(labelText()).toBe('回放中');

  paused = false;
  ui.render();
  jest.advanceTimersByTime(2000);
  expect(labelText()).toBe('笔迹 01');
  ui.unmount();
  expect(jest.getTimerCount()).toBe(0);
});
