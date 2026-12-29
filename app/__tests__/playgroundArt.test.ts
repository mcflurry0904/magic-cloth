import {
  charge,
  draw,
  inks,
  mix,
  newStroke,
  preview,
  save,
  type Stroke,
} from '../src/cloths/playground/toys/paint';
import { imprint, momentum, opening, polar, settle } from '../src/cloths/playground/toys/kaleidoscope';

const down = { x: 150, y: 200, t: 50 };
describe('ribbon studio', () => {
  it('expands on hold without counting tremor as a new stroke', () => {
    const dot = newStroke(down, 0, 0, 1);
    const charged = draw(dot, { ...down, x: 151, t: 700 });
    expect(charged.points).toHaveLength(1);
    expect(charged.points[0].width).toBeGreaterThan(dot.points[0].width * 3);
    expect(charge(2000)).toBeGreaterThan(charge(500));
    expect(charge(60000)).toBeLessThanOrEqual(122);
    expect(dot.points[0].width).toBe(20);
  });

  it('changes thickness and hue with instantaneous speed, looping through the palette', () => {
    const dot = newStroke(down, 0, 1, 1);
    const slow = draw(dot, { ...down, x: 200, t: 550 });
    const fast = draw(dot, { ...down, x: 200, t: 70 });
    expect(slow.points[1].width).toBeLessThan(fast.points[1].width);
    expect(slow.points[1].color).not.toEqual(fast.points[1].color);
    for (const ink of inks) expect(mix(ink, ink.length)).toEqual(ink[0].toLowerCase());
  });

  it('bridges coalesced ribbon events with bounded color steps and preserves endpoints', () => {
    const end = { x: 270, y: 250, t: 150 };
    const { points } = draw(newStroke(down, 0, 0, 1), end);
    expect(points).toHaveLength(7);
    expect(points[3]).toMatchObject({ x: 210, y: 225, t: 100 });
    expect(points[6]).toMatchObject(end);
    expect(new Set(points.map((k) => k.color)).size).toBe(7);
  });

  it('bounds long drags, replays in order and keeps each pen undoable', () => {
    let line = newStroke(down, 1, 2, 1);
    for (let i = 1; i < 1000; i++) line = draw(line, { ...down, x: i % 2 ? 50 : 250, t: i * 80 });
    expect(line.points.length).toBeLessThanOrEqual(112);
    expect(line.points[0]).toMatchObject(down);
    const dot = newStroke(down, 2, 0, 2);
    const history = save(save([], dot), line);
    expect(preview(history, 0)).toEqual([]);
    expect(preview(history, 2)[1].points).toEqual(line.points.slice(0, 1));
    expect(preview(history, 1000)).toEqual(history);
    expect(history.slice(0, -1)).toEqual([dot]);
    let many: Stroke[] = [];
    for (let i = 0; i < 100; ++i) many = save(many, { ...line, id: i });
    expect(many.flatMap((s) => s.points).length).toBeLessThanOrEqual(360);
    expect(many.at(-1)?.id).toBe(99);
    expect(preview(many, 1)[0].id).toBe(many[0].id);
  });

  it('keeps charge time independent of the last stationary velocity sample', () => {
    let dot = newStroke(down, 0, 0, 7);
    for (let ms = 40; ms <= 800; ms += 40) dot = draw(dot, { ...down, t: down.t + ms });
    expect(dot.points[0]).toMatchObject({ width: charge(800), t: down.t + 800 });
    const flick = draw(dot, { ...down, x: down.x + 50, t: down.t + 820 });
    expect(flick.points.at(-1)?.width).toBeCloseTo(40);
    expect(flick.id).toBe(7);
  });

  it('wraps both endpoints of a color blend for negative phases', () => {
    for (const ink of inks) {
      expect(mix(ink, -1)).toBe(ink[ink.length - 1].toLowerCase());
      expect(mix(ink, -2 * ink.length - 0.25)).toBe(mix(ink, ink.length - 0.25));
    }
  });
});

describe('bloom mirror', () => {
  it.each([6, 10, 14])('lands a %i-spoke wheel on its original axes in either direction', (count) => {
    expect(settle(0, count)).toBeCloseTo(360 / count);
    for (const spin of [-210, -85, -4, 37, 119, 210]) {
      const degrees = settle(spin, count);
      expect(Math.sign(degrees)).toBe(Math.sign(spin));
      expect(Math.abs(degrees)).toBeLessThanOrEqual(180);
      const steps = (degrees * count) / 360;
      expect(steps).toBeCloseTo(Math.round(steps));
    }
  });

  it('loads a repeatable set of nested rosettes', () => {
    expect(opening(42)).toEqual(opening(42));
    expect(opening(42)).not.toEqual(opening(43));
  });

  it('tracks the shortest arc, clamps out-of-field drags and bounds spin', () => {
    const first = { ...opening(1)[0], angle: 179 };
    const next = { ...first, ...polar({ x: -2, y: 250, t: 20 }, 100, first) };
    expect(next.angle).toBeCloseTo(180.46, 1);
    expect(next.radius).toBe(1.04);
    expect(momentum(first, next, 16)).toBeGreaterThan(0);
    expect(momentum(first, { ...next, angle: 0 }, 0)).toBe(-210);
    expect(polar({ x: 0, y: 0, t: 1 }, 0).radius).toBe(0.18);
  });

  it('blends short moves and keeps only six layers on a continuous arc', () => {
    const start = opening(42);
    const last = start[start.length - 1];
    expect(imprint(start, { ...last, angle: last.angle + 2 })).toHaveLength(4);
    let image = start;
    for (let i = 0; i < 50; ++i) image = imprint(image, { ...last, angle: i * 8 });
    expect(image).toHaveLength(6);
    expect(image[5].angle).toBe(392);
    expect(start).toEqual(opening(42));
  });
});
