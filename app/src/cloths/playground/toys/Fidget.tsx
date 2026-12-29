import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, Text, View, type GestureResponderEvent } from 'react-native';
import { spring } from '../engine/motion';
import { center, heavy, mono, row, type Theme } from '../theme';
import type { ToyProps } from '../types';
import {
  bumper,
  defaults,
  integrate,
  posts,
  radius,
  shoot,
  slider,
  STEP,
  toggle,
  turn,
  type Ball,
  type Settings,
  type Switch,
} from './fidgetModel';

const digits = (value: number) => String(Math.round(value)).padStart(2, '0');
const pegs = ['orange', 'mint', 'violet'] as const;

const Pegs = memo(function Pegs({
  t,
  scale,
  height,
  lit,
}: {
  t: Theme;
  scale: number;
  height: number;
  lit: number;
}) {
  const size = 2 * bumper * scale;
  return (
    <>
      {posts(height).map((p, i) => {
        const color = t[pegs[i]];
        return (
          <View
            key={i}
            style={[
              center,
              {
                position: 'absolute',
                left: p.x * scale - size / 2,
                top: p.y * scale - size / 2,
                width: size,
                height: size,
                borderRadius: size,
                backgroundColor: color,
                borderBottomWidth: 5,
                borderColor: '#0000003D',
                transform: [{ scale: lit === i ? 1.2 : 1 }],
              },
            ]}
          >
            <View
              style={{
                position: 'absolute',
                width: size + 12,
                height: size + 12,
                borderRadius: size,
                top: -6,
                borderWidth: lit === i ? 4 : 1.4,
                borderColor: lit === i ? t.paper : color + '66',
              }}
            />
            <View
              style={[
                center,
                {
                  width: size * 0.62,
                  height: size * 0.62,
                  borderRadius: size,
                  backgroundColor: lit === i ? t.paper : t.ink,
                },
              ]}
            >
              <Text style={[heavy, { fontSize: size * 0.45, color: lit === i ? t.ink : color }]}>✦</Text>
            </View>
          </View>
        );
      })}
    </>
  );
});

// Keep the frame clock and its paints local so the mechanical parts never rerender per frame.
function Table({
  t,
  width,
  height,
  controls,
  serial,
  fire,
}: {
  t: Theme;
  width: number;
  height: number;
  controls: Settings;
  serial: number;
  fire: () => void;
}) {
  const scale = width / 100,
    h = height / scale;
  const [path, setPath] = useState<Ball[]>([]);
  const latest = useRef(controls);
  useEffect(() => {
    latest.current = controls;
  }, [controls]);
  useEffect(() => {
    if (!serial) return;
    const obstacles = posts(h);
    let ball = shoot(latest.current, h);
    let elapsed = 0,
      last = 0;
    let history = [ball];
    let handle = requestAnimationFrame(tick);
    setPath(history);
    function tick(time: number) {
      elapsed += last ? Math.min(0.065, (time - last) / 1000) : STEP;
      last = time;
      while (elapsed >= STEP) {
        ball = integrate(ball, latest.current, h, obstacles);
        elapsed -= STEP;
      }
      history = ball.rolling ? [ball, ...history.slice(0, 6)] : [ball];
      setPath(history);
      if (ball.rolling) handle = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(handle);
  }, [serial, h]);
  const origin = shoot(controls, h, false);
  const ball = path[0] ?? origin;
  const lit = ball.age - ball.timeHit < 0.14 ? ball.lastHit : -1;
  const guide = shoot(controls, h);
  const trace = Array.from({ length: 7 }, (_, i) => {
    const time = (i + 1) * 0.024;
    return {
      x: origin.x + guide.vx * time,
      y: origin.y + guide.vy * time + (controls.gravity ? 0.5 * 227 * time * time : 0),
    };
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="弹射台"
      onPress={fire}
      style={{
        width: width + 20,
        height: height + 51,
        backgroundColor: t.dark,
        padding: 10,
        paddingTop: 0,
        borderRadius: 26,
        overflow: 'hidden',
      }}
    >
      <View style={[row, { height: 41, paddingHorizontal: 7, justifyContent: 'space-between' }]}>
        <Text style={[mono, { color: t.paper, fontSize: 15 }]}>弹射 {digits(serial)}</Text>
        <View style={[row, { gap: 5 }]}>
          {Array.from({ length: 10 }, (_, i) => (
            <View
              key={i}
              style={{
                width: 6,
                height: 15,
                transform: [{ skewX: '-15deg' }],
                backgroundColor: i * 10 < controls.power ? t.yellow : '#FFFFFF29',
              }}
            />
          ))}
        </View>
        <Text style={[mono, { color: t.mint, fontSize: 15 }]}>击中 {digits(ball.hits)}</Text>
      </View>
      <View style={{ width, height, borderRadius: 17, overflow: 'hidden', backgroundColor: t.ink }}>
        <View
          style={{
            position: 'absolute',
            width,
            height,
            borderWidth: 1,
            borderColor: '#FFFFFF31',
            borderRadius: 17,
          }}
        />
        <Pegs t={t} height={h} scale={scale} lit={lit} />
        {!ball.rolling &&
          trace.map(({ x, y }, i) => (
            <View
              key={'guide' + i}
              style={{
                position: 'absolute',
                left: x * scale - 2,
                top: y * scale - 2,
                backgroundColor: t.paper,
                width: 5,
                height: 5,
                borderRadius: 3,
                opacity: 0.9 - i * 0.08,
              }}
            />
          ))}
        {path.slice(1).map(({ x, y }, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: (x - radius) * scale,
              top: (y - radius) * scale,
              width: radius * scale * 2,
              height: radius * scale * 2,
              borderRadius: 30,
              backgroundColor: t.yellow,
              opacity: 0.56 - i * 0.08,
              transform: [{ scale: 0.85 - i * 0.1 }],
            }}
          />
        ))}
        <View
          style={{
            position: 'absolute',
            left: (ball.x - radius) * scale,
            top: (ball.y - radius) * scale,
            width: radius * scale * 2,
            height: radius * scale * 2,
            borderRadius: 30,
            backgroundColor: t.yellow,
            borderBottomWidth: 3,
            borderColor: '#00000025',
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: '22%',
              top: '17%',
              width: '36%',
              height: '36%',
              borderRadius: 9,
              backgroundColor: t.paper,
            }}
          />
        </View>
      </View>
    </Pressable>
  );
}

const levers: [Switch, string][] = [
  ['bounce', '强弹'],
  ['gravity', '重力'],
  ['reverse', '反向'],
];
function Lever({
  t,
  label,
  color,
  on,
  flip,
  width,
  height,
}: {
  t: Theme;
  label: string;
  color: string;
  on: boolean;
  flip: () => void;
  width: number;
  height: number;
}) {
  const [value] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const animation = Animated.spring(value, { ...spring, stiffness: 340, toValue: on ? 1 : 0 });
    animation.start();
    return () => animation.stop();
  }, [on, value]);
  const slot = Math.min(width - 16, height * 1.03),
    diameter = slot * 0.46;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={flip}
      style={({ pressed }) => [
        center,
        {
          width,
          height,
          gap: Math.min(height * 0.1, 10),
          backgroundColor: on ? color : t.paper,
          borderRadius: 22,
          borderBottomWidth: 4,
          borderColor: '#00000015',
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}
    >
      <View style={[row, { gap: 6 }]}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: on ? t.ink : t.line }} />
        <Text style={[heavy, { fontSize: 15, color: t.ink }]}>{label}</Text>
      </View>
      <View
        style={{ width: slot, height: diameter + 6, borderRadius: 60, backgroundColor: t.dark, padding: 3 }}
      >
        <Animated.View
          style={[
            center,
            {
              borderRadius: diameter,
              width: diameter,
              height: diameter,
              backgroundColor: t.paper,
              borderBottomWidth: 3,
              borderColor: '#00000017',
              transform: [
                {
                  translateX: value.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, slot - diameter - 6],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={[row, { gap: 2 }]}>
            {[1, 2, 3].map((i) => (
              <View
                key={i}
                style={{ width: 2, height: diameter * 0.4, backgroundColor: t.line, borderRadius: 2 }}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

function Wheel({
  t,
  diameter,
  angle,
  change,
}: {
  t: Theme;
  diameter: number;
  angle: number;
  change: (angle: number) => void;
}) {
  const grip = useRef<{ angle: number; rad: number } | null>(null);
  const half = diameter / 2;
  const read = ({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) =>
    Math.atan2(locationY - half, locationX - half);
  const tickMarks = useMemo(
    () =>
      Array.from({ length: 29 }, (_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            width: diameter,
            height: diameter,
            alignItems: 'center',
            transform: [{ rotate: -140 + i * 10 + 'deg' }],
          }}
        >
          <View
            style={{
              width: i % 4 ? 2 : 3,
              height: diameter * (i % 4 ? 0.04 : 0.075),
              borderRadius: 4,
              backgroundColor: i % 4 ? t.muted : t.ink,
            }}
          />
        </View>
      )),
    [diameter, t],
  );
  function release() {
    grip.current = null;
  }
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel="旋转角度"
      accessibilityValue={{ min: 15, max: 85, now: Math.round(angle) }}
      style={[center, { width: diameter, height: diameter }]}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        grip.current = { angle, rad: read(e) };
      }}
      onResponderMove={(e) => {
        if (!grip.current) return;
        const rad = read(e);
        const next = turn(grip.current.angle, grip.current.rad, rad);
        grip.current = { angle: next, rad };
        change(next);
      }}
      onResponderRelease={release}
      onResponderTerminate={release}
    >
      <View pointerEvents="none" style={[center, { width: diameter, height: diameter }]}>
        {tickMarks}
        <View
          style={[
            center,
            {
              width: diameter * 0.82,
              height: diameter * 0.82,
              borderRadius: half,
              backgroundColor: t.ink,
              borderBottomWidth: 6,
              borderColor: '#00000055',
            },
          ]}
        >
          <View
            style={{
              position: 'absolute',
              width: diameter * 0.74,
              height: diameter * 0.74,
              alignItems: 'center',
              transform: [{ rotate: (angle - 50) * 4 + 'deg' }],
            }}
          >
            <View
              style={{ width: 7, height: diameter * 0.155, backgroundColor: t.orange, borderRadius: 4 }}
            />
          </View>
          <View
            style={[
              center,
              {
                width: diameter * 0.42,
                height: diameter * 0.42,
                backgroundColor: t.blue,
                borderRadius: half,
              },
            ]}
          >
            <Text style={[mono, { fontSize: diameter * 0.15, color: t.ink }]}>{digits(angle)}°</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function Throttle({
  t,
  power,
  change,
  width,
}: {
  t: Theme;
  power: number;
  change: (power: number) => void;
  width: number;
}) {
  const move = (e: GestureResponderEvent) => change(slider(e.nativeEvent.locationX, width));
  const offset = ((width - 32) * power) / 100;
  return (
    <View
      style={[center, { width, height: 54 }]}
      accessibilityRole="adjustable"
      accessibilityLabel="推力"
      accessibilityValue={{ min: 0, max: 100, now: power }}
      onStartShouldSetResponder={() => true}
      onResponderGrant={move}
      onResponderMove={move}
      onResponderRelease={move}
    >
      <View pointerEvents="none" style={{ width, height: 13, backgroundColor: t.line, borderRadius: 7 }}>
        <View style={{ width: offset + 16, height: 13, backgroundColor: t.orange, borderRadius: 7 }} />
        <View
          style={[
            row,
            center,
            {
              position: 'absolute',
              top: -13,
              left: offset,
              width: 32,
              height: 39,
              gap: 3,
              borderRadius: 9,
              backgroundColor: t.dark,
              borderBottomWidth: 4,
              borderColor: '#00000044',
            },
          ]}
        >
          {[1, 2, 3].map((i) => (
            <View key={i} style={{ width: 2, height: 17, backgroundColor: t.paper, borderRadius: 2 }} />
          ))}
        </View>
      </View>
    </View>
  );
}

export function Fidget({ theme: t, width, height }: ToyProps) {
  const [settings, update] = useState<Settings>(defaults);
  const [serial, next] = useState(0);
  const fire = () => next((n) => n + 1);
  const gap = 10,
    lane = (width - gap) / 2;
  const controls = Math.min(height * 0.39, lane * 1.35);
  const bar = Math.min(height * 0.2, width * 0.315);
  const mat = height - controls - bar - 2 * gap;
  return (
    <View style={{ flex: 1, gap }}>
      <Table t={t} controls={settings} serial={serial} fire={fire} width={width - 20} height={mat - 51} />
      <View style={[row, { gap }]}>
        {levers.map(([key, label], i) => (
          <Lever
            t={t}
            key={key}
            label={label}
            color={t[pegs[i]]}
            width={(width - gap * 2) / 3}
            height={bar}
            on={settings[key]}
            flip={() => update((s) => toggle(s, key))}
          />
        ))}
      </View>
      <View style={[row, { gap, height: controls }]}>
        <View
          style={[
            center,
            { width: lane, height: controls, backgroundColor: t.paper, borderRadius: 23, gap: 7 },
          ]}
        >
          <Wheel
            t={t}
            diameter={Math.min(lane - 18, controls - 42)}
            angle={settings.angle}
            change={(angle) => update((s) => ({ ...s, angle }))}
          />
          <Text style={[heavy, { fontSize: 15, color: t.ink }]}>旋转角度</Text>
        </View>
        <View style={{ width: lane, height: controls, gap }}>
          <View style={[center, { flex: 1.28, backgroundColor: t.paper, borderRadius: 23, paddingTop: 6 }]}>
            <View style={[row, { width: lane - 30, justifyContent: 'space-between' }]}>
              <Text style={[heavy, { fontSize: 15, color: t.ink }]}>推力</Text>
              <Text style={[mono, { fontSize: 18, color: t.ink }]}>{digits(settings.power)}%</Text>
            </View>
            <Throttle
              t={t}
              width={lane - 24}
              power={settings.power}
              change={(power) => update((s) => ({ ...s, power }))}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="弹射"
            onPress={fire}
            style={({ pressed }) => [
              center,
              row,
              {
                flex: 1,
                backgroundColor: t.yellow,
                borderRadius: 24,
                gap: 11,
                borderBottomWidth: pressed ? 1 : 8,
                borderColor: '#00000025',
                transform: [{ translateY: pressed ? 6 : 0 }],
              },
            ]}
          >
            <Text style={[heavy, { fontSize: 26, color: t.ink }]}>弹射</Text>
            <Text style={[heavy, { fontSize: 30, color: t.ink }]}>{settings.reverse ? '↖' : '↗'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
