import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Key } from '../components/Key';
import type { Sample } from '../engine/motion';
import { useSurface } from '../engine/surface';
import { center, heavy, mono, palette, row } from '../theme';
import type { ToyProps } from '../types';
import { imprint, momentum, opening, polar, settle, type Petal } from './kaleidoscope';

const Wheel = memo(function Wheel({
  petal,
  count,
  colors,
  span,
}: {
  petal: Petal;
  count: number;
  colors: string[];
  span: number;
}) {
  const { radius, angle, form, color } = petal;
  const r = radius * span;
  const w = Math.min((r * 4.9) / count, 52),
    h = r * 0.69;
  const curved = form === 0;
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { zIndex: Math.round((1.1 - radius) * 100), transform: [{ rotate: angle + 'deg' }] },
      ]}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            StyleSheet.absoluteFill,
            {
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ rotate: (i * 360) / count + 'deg' }],
            },
          ]}
        >
          {form === 2 ? (
            <>
              <View
                style={{
                  position: 'absolute',
                  width: r * 0.1,
                  height: r * 0.92,
                  borderRadius: r,
                  backgroundColor: colors[color],
                  transform: [{ translateY: -r * 0.45 }, { rotate: '18deg' }],
                }}
              />
              <View
                style={[
                  center,
                  {
                    width: w,
                    height: w,
                    borderRadius: w / 2,
                    backgroundColor: colors[color],
                    transform: [{ translateY: -r * 0.86 }],
                  },
                ]}
              >
                <View
                  style={{
                    width: w * 0.55,
                    height: w * 0.55,
                    backgroundColor: colors[(color + 2) % 6],
                    borderRadius: w,
                  }}
                />
              </View>
            </>
          ) : (
            <View
              style={[
                center,
                {
                  width: w,
                  height: h,
                  backgroundColor: colors[color],
                  borderTopLeftRadius: w,
                  borderTopRightRadius: curved ? w : 1,
                  borderBottomLeftRadius: curved ? w : 1,
                  borderBottomRightRadius: w,
                  transform: [{ translateY: -r * 0.65 }, { rotate: curved ? '-9deg' : '14deg' }],
                },
              ]}
            >
              <View
                style={{
                  width: w * 0.34,
                  height: h * 0.67,
                  borderRadius: w,
                  backgroundColor: colors[(color + 1) % 6],
                }}
              />
              <View
                style={{
                  position: 'absolute',
                  width: w * 0.2,
                  height: w * 0.2,
                  top: h * 0.14,
                  borderRadius: w,
                  backgroundColor: 'white',
                }}
              />
            </View>
          )}
        </View>
      ))}
    </View>
  );
});

type Rotation = { angle: number | null; pending: ((degrees: number) => void)[] };

function useRotation() {
  const [turn] = useState(() => new Animated.Value(0));
  const rotation = useRef<Rotation>({ angle: 0, pending: [] });
  function stop() {
    rotation.current = { angle: 0, pending: [] };
    turn.stopAnimation();
  }
  useEffect(() => stop, [turn]);

  // Native stopAnimation reads are asynchronous. Replay even a quick tap's release
  // in order, and discard late native callbacks after a clear or unmount.
  function atRest(action: (degrees: number) => void) {
    const motion = rotation.current;
    if (motion.angle !== null) return action(motion.angle);
    if (motion.pending.push(action) > 1) return;
    turn.stopAnimation((current) => {
      if (motion !== rotation.current) return;
      const angle = current % 360;
      rotation.current = { angle, pending: [] };
      turn.setValue(angle);
      motion.pending.forEach(atRest);
    });
  }
  function spin(degrees: number) {
    atRest((from) => {
      const motion: Rotation = { angle: null, pending: [] };
      rotation.current = motion;
      const toValue = from + degrees;
      Animated.timing(turn, {
        toValue,
        duration: 960,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished || rotation.current !== motion || motion.pending.length) return;
        motion.angle = toValue % 360;
        turn.setValue(motion.angle);
      });
    });
  }
  return { turn, atRest, spin, stop };
}

export function Bloom({ theme: t, seed }: ToyProps) {
  const [count, setCount] = useState(10);
  const [form, setForm] = useState(0);
  const [rings, change] = useState(() => opening(seed));
  const { turn, atRest, spin, stop } = useRotation();
  const [scale] = useState(() => new Animated.Value(1));
  const colors = useMemo(() => palette(t), [t]);
  const serial = useRef(0);
  const active = useRef<{ petal: Petal; time: number; spin: number } | null>(null);
  const { width, height, onLayout, ready } = useSurface();
  const span = Math.min(width, height) * 0.427;
  useEffect(() => () => scale.stopAnimation(), [scale]);

  function touch({ nativeEvent: e }: GestureResponderEvent, start = false) {
    const p: Sample = { x: e.locationX - width / 2, y: e.locationY - height / 2, t: e.timestamp };
    if (start) {
      scale.setValue(0.83);
      Animated.spring(scale, { toValue: 1, stiffness: 200, damping: 10, useNativeDriver: true }).start();
    }
    atRest((offset) => {
      const prev = start ? null : active.current;
      if (start) serial.current++;
      const position = polar(p, span, prev?.petal, offset);
      const color = (serial.current + form + Math.floor(position.radius * 5)) % colors.length;
      const petal = { ...position, form, color };
      const flick = prev ? momentum(prev.petal, petal, p.t - prev.time) : 0;
      active.current = { petal, time: p.t, spin: prev ? prev.spin * 0.58 + flick * 0.42 : 0 };
      change((list) => imprint(list, petal));
    });
  }
  function release() {
    atRest(() => {
      const last = active.current;
      active.current = null;
      if (last) spin(settle(last.spin, count));
    });
  }
  return (
    <View style={{ flex: 1, gap: 12 }}>
      <View style={[row, { gap: 7 }]}>
        {['花瓣', '羽片', '珍珠'].map((label, i) => (
          <Key
            key={label}
            theme={t}
            label={label}
            active={form === i}
            onPress={() => {
              setForm(i);
              change((list) => list.map((r) => ({ ...r, form: i })));
              spin(360 / count);
            }}
          />
        ))}
      </View>
      <View
        style={{ flex: 1, borderRadius: 30, overflow: 'hidden', backgroundColor: t.dark }}
        onLayout={onLayout}
        onStartShouldSetResponder={() => ready}
        onResponderGrant={(e) => touch(e, true)}
        onResponderMove={(e) => touch(e)}
        onResponderRelease={release}
        onResponderTerminate={release}
      >
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, center]}>
          <View style={[row, { position: 'absolute', left: 18, top: 15, gap: 5 }]}>
            {colors.map((color, i) => (
              <View
                key={i}
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 6,
                  backgroundColor: color,
                }}
              />
            ))}
          </View>
          <Text style={[mono, { position: 'absolute', right: 18, top: 13, color: t.paper, fontSize: 15 }]}>
            {count} ×
          </Text>
          {[0.48, 0.87, 1.15].map((f) => (
            <View
              key={f}
              style={{
                position: 'absolute',
                width: 2 * f * span,
                height: 2 * f * span,
                borderRadius: f * span,
                borderColor: '#FFFFFF27',
                borderWidth: 1,
              }}
            />
          ))}
          {Array.from({ length: 48 }, (_, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                width: 2,
                height: i % 4 ? 4 : 11,
                backgroundColor: i % 4 ? '#FFFFFF60' : t.paper,
                transform: [{ rotate: 7.5 * i + 'deg' }, { translateY: -span * 1.11 }],
              }}
            />
          ))}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                transform: [
                  { rotate: turn.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) },
                  { scale },
                ],
              },
            ]}
          >
            {rings.map((petal, i) => (
              <Wheel key={i} {...{ petal, count, colors, span }} />
            ))}
          </Animated.View>
          <View
            style={[
              center,
              {
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: t.yellow,
                borderWidth: 5,
                borderColor: t.dark,
              },
            ]}
          >
            <View
              style={{
                width: 16,
                height: 5,
                borderRadius: 3,
                backgroundColor: t.ink,
                transform: [{ rotate: '-30deg' }],
              }}
            />
          </View>
          {height > width + 40 && (
            <Text style={[heavy, { color: t.paper, position: 'absolute', bottom: 18, fontSize: 14 }]}>
              轻点叠花　·　甩动旋转
            </Text>
          )}
        </View>
      </View>
      <View style={[row, { gap: 7, height: 50 }]}>
        {[6, 10, 14].map((n) => (
          <Key
            key={n}
            theme={t}
            label={n + ' 轴'}
            active={n === count}
            onPress={() => {
              setCount(n);
              spin(720 / n);
            }}
          />
        ))}
        <Key
          theme={t}
          color={t.yellow}
          label="清空"
          onPress={() => {
            stop();
            turn.setValue(0);
            active.current = null;
            serial.current = 0;
            change([]);
          }}
        />
      </View>
    </View>
  );
}
