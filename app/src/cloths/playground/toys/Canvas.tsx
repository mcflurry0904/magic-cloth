import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { center, mono, row } from '../theme';
import { Key } from '../components/Key';
import { clamp, type Sample } from '../engine/motion';
import { useSurface } from '../engine/surface';
import type { ToyProps } from '../types';
import { brushes, draw, inks, mix, newStroke, preview, save, type Knot, type Stroke } from './paint';

const Link = memo(function Link({ a, b, mode }: { a: Knot; b: Knot; mode: number }) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const angle = Math.atan2(dy, dx);
  const length = Math.hypot(dx, dy);
  const breadth = b.width;
  function band(w: number, h: number, color: string, offset = 0, rotation = angle, zIndex = 0) {
    return (
      <View
        style={{
          position: 'absolute',
          width: w,
          height: h,
          borderRadius: h,
          left: (a.x + b.x - w) / 2 + Math.sin(angle) * offset,
          top: (a.y + b.y - h) / 2 - Math.cos(angle) * offset,
          backgroundColor: color,
          zIndex,
          transform: [{ rotate: rotation + 'rad' }],
        }}
      />
    );
  }
  if (mode === 1) {
    const side = Math.sin(b.phase * 17) * 18;
    return (
      <>
        {band(length + 5, 5, b.color)}
        {band(9, 9, b.color, side)}
        {band(14, 3, 'white', -side)}
        {band(14, 3, 'white', -side, angle + Math.PI / 2)}
      </>
    );
  }
  if (mode === 2)
    return (
      <>
        {band(breadth, breadth, b.color)}
        {band(breadth * 0.55, 5, '#191923')}
      </>
    );
  return (
    <>
      {band(length + breadth * 1.45, breadth * 1.45, b.color + '21')}
      {band(length + breadth, breadth, b.color, 0, angle, 1)}
      {band(length + 4, 3.2, '#FFFFFFBE', 0, angle, 2)}
    </>
  );
});

const Line = memo(function Line({ stroke }: { stroke: Stroke }) {
  const { points, brush } = stroke;
  const p = points[0];
  const halo = (factor: number, backgroundColor: string) => {
    const d = p.width * factor;
    return (
      <View
        style={{
          position: 'absolute',
          left: p.x - d / 2,
          top: p.y - d / 2,
          width: d,
          height: d,
          borderRadius: d / 2,
          backgroundColor,
        }}
      />
    );
  };
  return (
    <View collapsable={false} style={StyleSheet.absoluteFill}>
      {(points.length === 1 || p.width > 35) && (
        <>
          {halo(1.6, p.color + '21')}
          {halo(1.26, p.color + '44')}
          {halo(1, p.color)}
          {halo(0.69, '#FFFFFF38')}
          {halo(0.35, '#FFFFFFC4')}
        </>
      )}
      {points.map((b, i) => (i === 0 ? null : <Link key={i} a={points[i - 1]} b={b} mode={brush} />))}
    </View>
  );
});

function Ripple({ x, y }: Sample) {
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const wave = Animated.timing(pulse, { toValue: 1, duration: 520, useNativeDriver: true });
    wave.start();
    return () => wave.stop();
  }, [pulse]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x - 46,
        top: y - 46,
        width: 92,
        height: 92,
        borderRadius: 46,
        borderWidth: 2,
        borderColor: 'white',
        opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.18, 1.8] }) }],
      }}
    />
  );
}

function sampleRibbon(width: number, height: number, brush: number, ink: number): Stroke {
  const points = Array.from({ length: 89 }, (_, i) => {
    const u = i / 88;
    const a = u * 2 * Math.PI;
    return {
      x: width * (0.5 - 0.33 * Math.cos(1.5 * a)),
      y: height * (0.18 + u * 0.64 + 0.125 * Math.sin(a * 1.5)),
      t: i * 15,
      color: mix(inks[ink], u * 6),
      phase: u * 6,
      width: 9 + 29 * Math.pow(Math.sin(a), 2),
    };
  });
  return { id: 0, holdStart: 0, points, brush, ink };
}

export function Canvas({ theme: t, paused }: ToyProps) {
  const [history, setHistory] = useState<Stroke[]>([]);
  const [brush, select] = useState(0);
  const [ink, tint] = useState(0);
  const [current, setCurrent] = useState<Stroke | null>(null);
  const [limit, setLimit] = useState<number | null>(null);
  const [demo, setDemo] = useState(true);
  const stroke = useRef<Stroke | null>(null);
  const serial = useRef(0);
  const hold = useRef<ReturnType<typeof setInterval> | null>(null);
  const { width, height, onLayout, ready } = useSurface();
  const sample = useMemo(
    () => (ready ? sampleRibbon(width, height, brush, ink) : null),
    [ready, width, height, brush, ink],
  );
  function stop() {
    if (hold.current !== null) clearInterval(hold.current);
    hold.current = null;
  }
  useEffect(() => stop, []);
  useEffect(() => {
    if (paused) stop();
  }, [paused]);
  const total = history.reduce((sum, s) => sum + s.points.length, 0);
  const playing = limit !== null;
  useEffect(() => {
    if (!playing || paused) return;
    const id = setInterval(
      () => {
        setLimit((n) => (n == null || n >= total ? null : n + Math.max(1, Math.ceil(total / 60))));
      },
      Math.min(240, Math.max(26, 1400 / Math.max(1, total))),
    );
    return () => clearInterval(id);
  }, [playing, total, paused]);

  function point({ nativeEvent: e }: GestureResponderEvent): Sample {
    return { x: clamp(e.locationX, 0, width), y: clamp(e.locationY, 0, height), t: e.timestamp };
  }
  function extend(p: Sample) {
    if (!stroke.current || paused) return;
    stroke.current = draw(stroke.current, p);
    if (stroke.current.points.length > 1) stop();
    setCurrent(stroke.current);
  }
  function start(e: GestureResponderEvent) {
    if (paused) return;
    stop();
    setDemo(false);
    setLimit(null);
    const p = point(e);
    stroke.current = newStroke(p, brush, ink, ++serial.current);
    setCurrent(stroke.current);
    const startTime = performance.now();
    hold.current = setInterval(() => {
      extend({ ...p, t: p.t + (performance.now() - startTime) });
    }, 42);
  }
  function end(e?: GestureResponderEvent) {
    stop();
    if (e) extend(point(e));
    const line = stroke.current;
    if (line) setHistory((list) => save(list, line));
    stroke.current = null;
    setCurrent(null);
  }
  function replace(list: Stroke[]) {
    stop();
    setDemo(false);
    stroke.current = null;
    setCurrent(null);
    setLimit(null);
    setHistory(list);
  }

  return (
    <View style={{ flex: 1, gap: 10 }}>
      <View style={[row, { gap: 7 }]}>
        {brushes.map((label, i) => (
          <Key key={label} theme={t} label={label} active={i === brush} onPress={() => select(i)} />
        ))}
      </View>
      <View
        style={{ flex: 1, backgroundColor: t.dark, borderRadius: 26, overflow: 'hidden' }}
        onLayout={onLayout}
        onStartShouldSetResponder={() => ready}
        onResponderGrant={start}
        onResponderMove={(e) => extend(point(e))}
        onResponderRelease={end}
        onResponderTerminate={() => end()}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {Array.from({ length: 10 }, (_, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                height: '100%',
                width: 1,
                left: (5 + i * 10 + '%') as `${number}%`,
                backgroundColor: '#FFFFFF0B',
              }}
            />
          ))}
          <Text style={[mono, { position: 'absolute', top: 16, left: 18, color: '#FFFFFFAD', fontSize: 12 }]}>
            {demo ? '试一笔' : playing ? '回放中' : '笔迹 ' + String(history.length).padStart(2, '0')}
          </Text>
          {demo && sample && <Line stroke={sample} />}
          {(limit === null ? history : preview(history, limit)).map((s) => (
            <Line key={s.id} stroke={s} />
          ))}
          {current && <Line stroke={current} />}
          {current && <Ripple {...current.points[0]} />}
        </View>
      </View>
      <View style={[row, { height: 48, justifyContent: 'space-evenly' }]}>
        {inks.map((colors, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={['彩虹', '极光', '日落', '紫霞', '月白'][i]}
            accessibilityState={{ selected: ink === i }}
            onPress={() => tint(i)}
            style={[
              row,
              center,
              {
                width: 52,
                height: 46,
                borderRadius: 23,
                backgroundColor: i === 4 ? t.dark : t.paper,
                borderWidth: 2.5,
                borderColor: ink === i ? (i === 4 ? t.blue : t.ink) : t.paper,
              },
            ]}
          >
            {[0, 1, 2].map((j) => (
              <View
                key={j}
                style={{
                  width: 18,
                  height: 28,
                  marginHorizontal: -4,
                  borderRadius: 10,
                  backgroundColor: colors[Math.round((j * (colors.length - 1)) / 2)],
                  transform: [{ rotate: '20deg' }],
                }}
              />
            ))}
          </Pressable>
        ))}
      </View>
      <View style={[row, { gap: 8 }]}>
        <Key
          theme={t}
          label="撤销"
          disabled={!history.length}
          onPress={() => replace(history.slice(0, -1))}
        />
        <Key
          theme={t}
          color={t.yellow}
          label={playing ? '结束回放' : '▶  重放'}
          disabled={!history.length}
          onPress={() => setLimit(playing ? null : 0)}
        />
        <Key theme={t} label="清屏" onPress={() => replace([])} />
      </View>
    </View>
  );
}
