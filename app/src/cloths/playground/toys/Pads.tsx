import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { Key } from '../components/Key';
import { clamp, spring } from '../engine/motion';
import { useSurface } from '../engine/surface';
import { center, heavy, mono, palette, row, type Theme } from '../theme';
import type { ToyProps } from '../types';
import { cols, distance, freshPads, keys, padAt, padModes, pressPad, rows, sweep } from './padsModel';

// Every origin reuses the same set of relative row/column delays.
function makeWaves(clock: Animated.Value) {
  return keys.map((i) => {
    const d = distance(0, i);
    const lag = 0.01 + d * 0.079;
    return clock.interpolate({
      inputRange: [0, lag, lag + 0.08, lag + 0.39, 1],
      outputRange: [0, 0, d ? 0.83 : 1, 0, 0],
    });
  });
}

const Ripple = React.createContext<{ origin: number; waves: ReturnType<typeof makeWaves> } | null>(null);

function Glow({ index, color }: { index: number; color: string }) {
  const { origin, waves } = React.useContext(Ripple)!;
  const dx = Math.abs((index % cols) - (origin % cols));
  const dy = Math.abs(Math.floor(index / cols) - Math.floor(origin / cols));
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: waves[dy * cols + dx] }]}
    />
  );
}

const Keycap = memo(function Keycap({
  index,
  tint,
  held,
  lit,
  bubble,
  theme: t,
}: {
  index: number;
  tint: string;
  held: boolean;
  lit: boolean;
  bubble: boolean;
  theme: Theme;
}) {
  const [travel] = useState(() => new Animated.Value(0));
  const sunken = bubble && !lit;
  const pressed = held && !sunken;
  const engaged = useRef(false);
  useEffect(() => {
    if (!engaged.current && !pressed) return;
    engaged.current = pressed;
    const motion = Animated.spring(travel, {
      ...spring,
      toValue: pressed ? 1 : 0,
      stiffness: pressed ? 780 : 310,
      damping: pressed ? 37 : 13,
    });
    motion.start();
    return () => motion.stop();
  }, [travel, pressed]);

  const radius = bubble ? 50 : 14;
  const transform = useMemo(
    () => [
      { translateY: travel.interpolate({ inputRange: [0, 1], outputRange: [0, 5] }) },
      { scale: travel.interpolate({ inputRange: [0, 1], outputRange: [1, 0.94] }) },
    ],
    [travel],
  );
  const face = lit ? tint : sunken ? '#161622' : '#434354';
  const dot = lit ? t.ink : tint;
  return (
    <View style={{ width: '20%', height: '16.666667%', padding: 3.5 }}>
      <View style={{ flex: 1, borderRadius: radius + 2, padding: 2, backgroundColor: '#10101A' }}>
        <View style={{ flex: 1, borderRadius: radius, backgroundColor: face }}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#00000052', borderRadius: radius }]} />
          <Animated.View
            style={[
              center,
              {
                flex: 1,
                marginBottom: sunken ? 0 : 6,
                backgroundColor: face,
                borderRadius: radius,
                overflow: 'hidden',
                transform: sunken ? undefined : transform,
              },
            ]}
          >
            <Glow index={index} color={lit ? t.paper : tint} />
            {!sunken && (
              <View
                style={{
                  position: 'absolute',
                  top: 2,
                  left: '19%',
                  width: '62%',
                  height: 3,
                  backgroundColor: lit ? '#FFFFFF66' : '#FFFFFF22',
                  borderRadius: 2,
                }}
              />
            )}
            <View
              style={[
                center,
                {
                  width: '53%',
                  aspectRatio: 1,
                  borderRadius: 40,
                  backgroundColor: sunken ? '#282836' : lit ? '#FFFFFF30' : '#18182A45',
                  borderWidth: 1.2,
                  borderColor: sunken ? '#10101A' : lit ? '#FFFFFF77' : '#FFFFFF16',
                },
              ]}
            >
              {!sunken && (
                <View
                  style={{
                    width: lit ? 14 : 8,
                    height: lit ? 14 : 8,
                    borderRadius: 9,
                    borderColor: dot,
                    borderWidth: lit ? 4 : 0,
                    backgroundColor: lit ? 'transparent' : dot,
                  }}
                />
              )}
            </View>
          </Animated.View>
        </View>
      </View>
    </View>
  );
});

const Scope = memo(function Scope({
  clock,
  note,
  colors,
}: {
  clock: Animated.Value;
  note: number;
  colors: string[];
}) {
  return (
    <View style={[row, { flex: 1, height: '100%', gap: 2 }]}>
      {Array.from({ length: 21 }, (_, i) => {
        const wave = Math.abs(Math.sin(i * 0.47 + note * 0.35) * Math.sin(i * 0.19));
        const floor = 0.08 + wave * 0.42;
        return (
          <Animated.View
            key={i}
            style={{
              flex: 1,
              height: '100%',
              borderRadius: 8,
              backgroundColor: colors[Math.floor(i / 4)],
              transform: [
                {
                  scaleY: clock.interpolate({
                    inputRange: [0, 0.12, 0.3, 0.55, 1],
                    outputRange: [floor, 0.42 + 0.57 * wave, floor, 0.25 + 0.55 * wave, floor],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
});

export function Pads({ seed, theme: t, height, paused }: ToyProps) {
  const [pads, setPads] = useState(() => freshPads(seed));
  const [held, setHeld] = useState(-1);
  const [note, setNote] = useState<number | null>(null);
  const [column, setColumn] = useState(0);
  const [clock] = useState(() => new Animated.Value(0));
  const stroke = useRef({ last: -1, seen: new Set<number>() });
  const colors = useMemo(() => palette(t), [t]);
  const meter = clamp(height * 0.16, 57, 106);
  const surface = useSurface();
  const bubble = pads.mode === '泡泡',
    scan = pads.mode === '扫频';
  const empty = !pads.lights.length;
  const waves = useMemo(() => makeWaves(clock), [clock]);
  const origin = note ?? (scan ? column + Math.floor(rows / 2) * cols : 0);
  const ripple = useMemo(() => ({ origin, waves }), [origin, waves]);
  const count =
    pads.mode === '瞬亮' ? pads.strikes : bubble ? keys.length - pads.lights.length : pads.lights.length;

  useEffect(() => {
    if (!scan || paused) return;
    const timer = setInterval(() => {
      setNote(null);
      setColumn((c) => (c + 1) % cols);
    }, 260);
    return () => clearInterval(timer);
  }, [scan, paused]);

  useEffect(() => {
    if (!bubble || !empty || paused) return;
    const timer = setTimeout(() => setPads((s) => ({ ...s, lights: [...keys] })), 720);
    return () => clearTimeout(timer);
  }, [bubble, empty, paused]);

  useEffect(() => {
    if (paused || (!pads.strikes && !scan)) return;
    clock.setValue(0);
    const wave = Animated.timing(clock, {
      toValue: 1,
      duration: scan ? 245 : 740,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    wave.start();
    return () => wave.stop();
  }, [clock, pads.strikes, scan, column, paused]);

  function touch({ nativeEvent: e }: GestureResponderEvent) {
    if (!surface.ready || paused) return;
    const id = padAt(e.locationX, e.locationY, surface.width, surface.height);
    const current = stroke.current;
    if (id === current.last) return;
    const struck = sweep(current.last, id).filter(
      (i) => !current.seen.has(i) && (!bubble || pads.lights.includes(i)),
    );
    current.last = id;
    setHeld(id);
    if (!struck.length) return;
    struck.forEach((i) => current.seen.add(i));
    setNote(struck[struck.length - 1]);
    setPads((state) => struck.reduce(pressPad, state));
  }

  function release() {
    stroke.current = { last: -1, seen: new Set() };
    setHeld(-1);
  }

  return (
    <View style={{ flex: 1, gap: 10 }}>
      <View
        style={{
          flex: 1,
          backgroundColor: t.dark,
          borderRadius: 28,
          paddingHorizontal: 9,
          paddingBottom: 12,
        }}
      >
        <View style={[row, { height: meter, gap: 12, padding: 10 }]}>
          <View>
            <Text style={[mono, { fontSize: 25, color: t.paper }]}>{String(count).padStart(2, '0')}</Text>
            <Text style={[heavy, { fontSize: 12, color: t.mint }]}>
              {bubble ? '第' + (pads.rounds + 1) + ' 盘' : pads.mode === '瞬亮' ? '敲击' : '已亮'}
            </Text>
          </View>
          <Scope clock={clock} note={note ?? (scan ? column * 3 : 0)} colors={colors} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              release();
              setPads(bubble ? freshPads(seed, pads.mode) : { ...pads, lights: [], strikes: 0 });
              clock.setValue(0);
              setNote(null);
            }}
            style={({ pressed }) => [
              center,
              { backgroundColor: pressed ? t.mint : '#FFFFFF18', borderRadius: 14, width: 53, height: 44 },
            ]}
          >
            <Text style={[heavy, { fontSize: 14, color: t.paper }]}>{bubble ? '再来' : '清空'}</Text>
          </Pressable>
        </View>
        <View
          style={{ flex: 1 }}
          onLayout={surface.onLayout}
          onStartShouldSetResponder={() => true}
          onResponderGrant={touch}
          onResponderMove={touch}
          onResponderRelease={release}
          onResponderTerminate={release}
        >
          <View pointerEvents="none" style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
            <Ripple.Provider value={ripple}>
              {keys.map((i) => (
                <Keycap
                  key={i}
                  index={i}
                  tint={colors[Math.floor(i / cols)]}
                  theme={t}
                  held={held === i}
                  bubble={bubble}
                  lit={pads.lights.includes(i) || (scan && column === i % cols) || (held === i && !bubble)}
                />
              ))}
            </Ripple.Provider>
          </View>
        </View>
      </View>
      <View style={[row, { gap: 7 }]}>
        {padModes.map((mode) => (
          <Key
            key={mode}
            theme={t}
            label={mode}
            active={pads.mode === mode}
            onPress={() => {
              if (mode === pads.mode) return;
              release();
              setNote(null);
              setColumn(0);
              clock.setValue(0);
              setPads(freshPads(seed, mode));
            }}
          />
        ))}
      </View>
    </View>
  );
}
