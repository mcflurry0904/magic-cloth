import React from 'react';
import { View, type ViewStyle } from 'react-native';
import { palette, type Theme } from '../theme';
import type { Route } from '../types';

// Coordinates describe a 100-unit print. The same die is used on keys and in the dock.
export function Mark({
  route,
  theme: t,
  size,
  flat,
  plate,
}: {
  route: Route;
  theme: Theme;
  size: number;
  flat?: string;
  plate?: string;
}) {
  const u = size / 100,
    k = flat || t.ink,
    p = plate || t.paper;
  const colors = palette(t);
  function block(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
    angle = 0,
    extra?: ViewStyle,
  ) {
    return (
      <View
        key={[x, y, w, h, angle].join('/')}
        style={{
          position: 'absolute',
          left: x * u,
          top: y * u,
          width: w * u,
          height: h * u,
          borderRadius: r * u,
          backgroundColor: color,
          transform: [{ rotate: angle + 'deg' }],
          ...extra,
        }}
      />
    );
  }
  function disc(x: number, y: number, d: number, color: string) {
    return block(x - d / 2, y - d / 2, d, d, d / 2, color);
  }
  function print() {
    switch (route) {
      case 'hub':
        return (
          <>
            {disc(27, 27, 40, k)}
            {block(54, 9, 38, 38, 8, k, 12)}
            {block(7, 55, 40, 38, 8, k)}
            {disc(73, 74, 40, k)}
          </>
        );
      case 'bloom':
        return (
          <>
            {Array.from({ length: 12 }, (_, i) => (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  width: size,
                  height: size,
                  transform: [{ rotate: i * 30 + 'deg' }],
                }}
              >
                {block(40, 0, 20, 44, 12, flat || colors[i % 6], 12)}
                {!flat && disc(48, 10, 6, t.paper)}
              </View>
            ))}
            {disc(50, 50, 49, k)}
            {disc(50, 50, 38, flat ? p : t.yellow)}
            {!flat && (
              <>
                {block(43, 43, 4, 10, 3, k)}
                {block(54, 43, 4, 10, 3, k)}
                {block(43, 55, 15, 7, 7, k, 0, { borderTopLeftRadius: 0, borderTopRightRadius: 0 })}
              </>
            )}
          </>
        );
      case 'canvas':
        return (
          <>
            {[0, 1, 2].map((i) =>
              block(14 + i * 26, i === 1 ? 4 : 19, 22, 72, 11, flat || [k, t.paper, t.orange][i], 28),
            )}
            {disc(82, 13, 15, k)}
          </>
        );
      case 'pads':
        return (
          <>
            {Array.from({ length: 9 }, (_, i) =>
              block(
                6 + (i % 3) * 31,
                6 + Math.floor(i / 3) * 31,
                26,
                26,
                7,
                flat || (i === 2 || i === 4 || i === 7 ? p : k),
              ),
            )}
          </>
        );
      case 'whack':
        return (
          <>
            {disc(50, 50, 91, k)}
            {disc(50, 50, 70, flat ? p : t.paper)}
            {disc(50, 50, 52, k)}
            {disc(50, 50, 27, flat ? p : t.orange)}
            {block(42, 24, 59, 9, 4, k, -45)}
            {block(75, 5, 21, 20, 3, k)}
          </>
        );
      case 'cards':
        return (
          <>
            {block(14, 19, 54, 72, 8, k, -20)}
            {block(34, 11, 55, 76, 8, flat ? p : t.paper, 13, { borderWidth: 5 * u, borderColor: k })}
            {disc(61, 48, 30, flat || t.orange)}
            {disc(61, 48, 13, k)}
          </>
        );
      case 'grid2048':
        return (
          <>
            {block(5, 5, 42, 42, 9, k)}
            {block(53, 5, 42, 42, 9, flat || t.paper)}
            {block(5, 53, 90, 42, 9, k)}
            {block(29, 70, 42, 8, 4, p)}
            {block(46, 60, 8, 28, 4, p)}
          </>
        );
      case 'fidget':
        return (
          <>
            {block(12, 6, 34, 88, 17, k)}
            {block(54, 6, 34, 88, 17, k)}
            {disc(29, 24, 24, p)}
            {disc(71, 76, 24, flat ? p : t.yellow)}
          </>
        );
    }
  }
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      {print()}
    </View>
  );
}
