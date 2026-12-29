import { clamp, gesture, type Sample } from '../engine/motion';

export const brushes = ['丝带', '星砂', '印章'];
export const inks = [
  ['#FF604A', '#FFAF44', '#FFD950', '#54F8BA', '#55C5FF', '#AE83FF', '#FF85CE'],
  ['#33CEFF', '#71FFDA', '#D1FF73'],
  ['#FF547E', '#FF9142', '#FFF26A'],
  ['#896AFF', '#ED8AFF', '#FFB5DE'],
  ['#FFFFFF', '#BDD3FF', '#F6FAFF'],
];

export function mix(colors: string[], phase: number) {
  const i = Math.floor(phase);
  const len = colors.length;
  const index = ((i % len) + len) % len;
  const a = colors[index],
    b = colors[(index + 1) % len];
  return (
    '#' +
    [1, 3, 5]
      .map((n) => {
        const low = parseInt(a.slice(n, n + 2), 16);
        const high = parseInt(b.slice(n, n + 2), 16);
        return Math.round(low + (high - low) * (phase - i))
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

export interface Knot extends Sample {
  width: number;
  phase: number;
  color: string;
}
export interface Stroke {
  id: number;
  holdStart: number;
  brush: number;
  ink: number;
  points: Knot[];
}
export function newStroke(p: Sample, brush: number, ink: number, id: number): Stroke {
  return { id, holdStart: p.t, brush, ink, points: [{ ...p, width: 20, phase: 0, color: inks[ink][0] }] };
}

export function charge(ms: number) {
  return 20 + 102 * (1 - Math.exp(-Math.max(0, ms - 95) / 670));
}

export function draw(stroke: Stroke, p: Sample): Stroke {
  const { points, brush, ink } = stroke;
  const prev = points[points.length - 1];
  const { distance, speed } = gesture(prev, p);
  if (distance < (brush === 2 ? 15 : 4)) {
    if (points.length > 1 || p.t <= prev.t) return stroke;
    // Charge over the entire hold, but measure flick velocity only since the latest sample.
    const ms = p.t - stroke.holdStart;
    return {
      ...stroke,
      points: [{ ...prev, t: p.t, width: charge(ms), color: mix(inks[ink], ms / 500) }],
    };
  }

  const phase = prev.phase + distance / (88 - 21 * clamp(speed / 2));
  const width = 0.42 * Math.min(40, prev.width) + 0.58 * (10 + 30 * clamp(speed / 1.8));
  // Fill gaps when Android coalesces move events during a fast flick.
  const parts = brush === 0 ? Math.min(6, Math.ceil(distance / 15)) : 1;
  const next = Array.from({ length: parts }, (_, i) => {
    const u = (i + 1) / parts;
    const hue = prev.phase + (phase - prev.phase) * u;
    return {
      x: prev.x + (p.x - prev.x) * u,
      y: prev.y + (p.y - prev.y) * u,
      t: prev.t + (p.t - prev.t) * u,
      width: Math.min(prev.width, 40) * (1 - u) + width * u,
      phase: hue,
      color: mix(inks[ink], hue),
    };
  });
  // Decimate old samples in pairs instead of dropping the beginning of a long stroke.
  const base =
    points.length + parts <= 112 ? points : points.filter((_, i) => i % 2 === 0 || i === points.length - 1);
  return { ...stroke, points: [...base, ...next] };
}

export function save(history: Stroke[], stroke: Stroke) {
  const list = [...history.slice(-23), stroke];
  let size = 0;
  for (let i = list.length - 1; i >= 0; --i) {
    size += list[i].points.length;
    if (size > 360) return list.slice(i + 1);
  }
  return list;
}

export function preview(history: Stroke[], limit: number) {
  const visible: Stroke[] = [];
  for (const line of history) {
    if (limit <= 0) break;
    visible.push(limit >= line.points.length ? line : { ...line, points: line.points.slice(0, limit) });
    limit -= line.points.length;
  }
  return visible;
}
