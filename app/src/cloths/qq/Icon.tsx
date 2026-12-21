import React from 'react';
import { View } from 'react-native';

type Path = number[];
// Stroke coordinates in a 24 x 24 view box, rendered locally with rotated RN views.
const lines: Record<string, Path[]> = {
  back: [[15, 2, 5, 12, 15, 22]],
  next: [[8, 3, 17, 12, 8, 21]],
  plus: [
    [12, 2, 12, 22],
    [2, 12, 22, 12],
  ],
  menu: [
    [3, 5, 21, 5],
    [3, 12, 21, 12],
    [3, 19, 21, 19],
  ],
  search: [[15, 15, 21, 21]],
  channel: [
    [9, 2, 5, 22],
    [19, 2, 15, 22],
    [2, 8, 22, 8],
    [1, 16, 21, 16],
  ],
  person: [[4, 21, 5, 17, 9, 14, 15, 14, 19, 17, 20, 21, 4, 21]],
  add: [
    [2, 21, 3, 17, 7, 14, 12, 14, 15, 16],
    [16, 9, 23, 9],
    [19.5, 5, 19.5, 13],
  ],
  scan: [
    [3, 8, 3, 4, 5, 2, 9, 2],
    [15, 2, 19, 2, 21, 4, 21, 8],
    [3, 16, 3, 20, 5, 22, 9, 22],
    [15, 22, 19, 22, 21, 20, 21, 16],
    [2, 12, 22, 12],
  ],
  transfer: [
    [18, 12, 18, 22],
    [14, 16, 18, 12, 22, 16],
    [11, 19, 3, 19, 3, 4, 10, 4, 13, 7, 21, 7, 21, 10],
  ],
  pay: [
    [3, 7, 3, 3, 7, 3],
    [17, 3, 21, 3, 21, 7],
    [3, 17, 3, 21, 7, 21],
    [17, 21, 21, 21, 21, 17],
    [8, 7, 12, 12, 16, 7],
    [8, 12, 16, 12],
    [12, 12, 12, 18],
    [8, 15, 16, 15],
  ],
  phone: [[3, 5, 6, 2, 10, 8, 8, 11, 13, 16, 17, 14, 22, 18, 19, 22, 14, 21, 8, 17, 4, 11, 3, 5]],
  signal: [
    [4, 6, 2, 12, 4, 18],
    [20, 6, 22, 12, 20, 18],
    [8, 9, 7, 12, 8, 15],
    [16, 9, 17, 12, 16, 15],
  ],
  location: [[5, 13, 12, 22, 19, 13]],
  mic: [
    [4, 12, 5, 16, 9, 19, 15, 19, 19, 16, 20, 12],
    [12, 19, 12, 23],
  ],
  photo: [[3, 17, 9, 11, 14, 16, 17, 13, 21, 17]],
  camera: [[3, 7, 7, 7, 9, 4, 15, 4, 17, 7, 21, 7, 21, 20, 3, 20, 3, 7]],
  smile: [[8, 14, 10, 16, 14, 16, 16, 14]],
  more: [
    [6, 12, 18, 12],
    [12, 6, 12, 18],
  ],
  chat: [[6, 18, 6, 22, 12, 19]],
  live: [[14, 9, 18, 4, 21, 10, 14, 9]],
  game: [
    [5, 12, 11, 12],
    [8, 9, 8, 15],
  ],
  notice: [
    [7, 10, 17, 10],
    [7, 14, 13, 14],
  ],
  pc: [
    [7, 20, 17, 20],
    [12, 17, 12, 20],
  ],
  shield: [
    [4, 5, 12, 2, 20, 5, 19, 15, 16, 19, 12, 22, 8, 19, 5, 15, 4, 5],
    [8, 12, 11, 15, 16, 9],
  ],
};
// x, y, width, height, radius, solid
const loops: Record<string, Path[]> = {
  search: [[3, 3, 14, 14, 7]],
  person: [[8, 3, 8, 9, 5]],
  add: [[5, 3, 8, 9, 5]],
  location: [
    [4, 2, 16, 15, 8],
    [10, 8, 4, 4, 2, 1],
  ],
  signal: [[10, 10, 4, 4, 2, 1]],
  mic: [[8, 2, 8, 14, 4]],
  photo: [
    [2, 3, 20, 18, 4],
    [14, 6, 4, 4, 2],
  ],
  camera: [[8, 9, 8, 8, 4]],
  smile: [
    [2, 2, 20, 20, 10],
    [8, 8, 2, 3, 1, 1],
    [14, 8, 2, 3, 1, 1],
  ],
  more: [[2, 2, 20, 20, 10]],
  chat: [
    [2, 3, 20, 16, 9],
    [7, 10, 2, 2, 1, 1],
    [15, 10, 2, 2, 1, 1],
  ],
  live: [[2, 3, 18, 18, 9]],
  game: [
    [2, 5, 20, 14, 6],
    [14, 11, 2, 2, 1, 1],
    [17, 9, 2, 2, 1, 1],
  ],
  pc: [[2, 3, 20, 14, 2]],
  notice: [[3, 3, 18, 18, 4]],
};

export type IconName = keyof typeof lines;

export function Icon({
  name,
  size = 22,
  color = '#17181a',
  active = false,
}: {
  name: IconName;
  size?: number;
  color?: string;
  active?: boolean;
}) {
  const scale = size / 24;
  const stroke = (active ? 2.3 : 1.8) * scale;
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      {lines[name]?.map((points, j) =>
        points.map((x, i) => {
          if (i % 2 || i + 2 >= points.length) return null;
          const y = points[i + 1],
            dx = points[i + 2] - x,
            dy = points[i + 3] - y;
          const width = Math.hypot(dx, dy) * scale + stroke * 0.85;
          return (
            <View
              key={j + '-' + i}
              style={{
                position: 'absolute',
                left: (x + dx / 2) * scale - width / 2,
                top: (y + dy / 2) * scale - stroke / 2,
                width,
                height: stroke,
                backgroundColor: color,
                borderRadius: stroke,
                transform: [{ rotate: Math.atan2(dy, dx) + 'rad' }],
              }}
            />
          );
        }),
      )}
      {loops[name]?.map(([x, y, w, h, r, fill], i) => {
        const solid = active && name === 'chat';
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: x * scale,
              top: y * scale,
              width: w * scale,
              height: h * scale,
              borderRadius: r * scale,
              borderColor: color,
              borderWidth: fill ? 0 : stroke,
              backgroundColor: solid && fill ? 'white' : solid || fill ? color : 'transparent',
            }}
          />
        );
      })}
    </View>
  );
}
