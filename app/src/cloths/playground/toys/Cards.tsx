import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View, type GestureResponderEvent } from 'react-native';
import { spring, type Sample } from '../engine/motion';
import { useSurface } from '../engine/surface';
import { center, heavy, mono, row, type Theme } from '../theme';
import type { ToyProps } from '../types';
import { deal, editions, pull, throwTo, vote, type Deck, type Vote } from './cardsModel';

// Prints are drawn on a 320-unit square. Black eyes and a dot of light recur in each edition.
function Print({ id, t, side }: { id: number; t: Theme; side: number }) {
  const u = side / 320;
  const { paper, ink, mint, orange, yellow, blue, pink, violet } = t;
  const shape = (x: number, y: number, w: number, h: number, r: number, color: string, deg = 0) => (
    <View
      style={{
        position: 'absolute',
        left: x * u,
        top: y * u,
        width: w * u,
        height: h * u,
        backgroundColor: color,
        borderRadius: r * u,
        transform: [{ rotate: deg + 'deg' }],
      }}
    />
  );
  const dot = (x: number, y: number, d: number, color: string) =>
    shape(x - d / 2, y - d / 2, d, d, d / 2, color);
  const face = (x: number, y: number, d: number, tilt: number) => (
    <View
      style={{
        position: 'absolute',
        width: d * u,
        height: d * u,
        left: (x - d / 2) * u,
        top: (y - d / 2) * u,
        borderRadius: d * u,
        backgroundColor: ink,
        transform: [{ rotate: tilt + 'deg' }],
      }}
    >
      {[0.29, 0.56].map((i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: i * d * u,
            top: 0.22 * d * u,
            width: 0.16 * d * u,
            height: 0.34 * d * u,
            backgroundColor: paper,
            borderRadius: 12 * u,
          }}
        />
      ))}
      <View
        style={{
          position: 'absolute',
          left: 0.29 * d * u,
          top: 0.38 * d * u,
          width: 0.43 * d * u,
          height: 0.43 * d * u,
          borderWidth: 0.04 * d * u,
          borderRadius: d * u,
          borderColor: 'transparent',
          borderBottomColor: paper,
        }}
      />
    </View>
  );
  const star = (x: number, y: number, d: number, color: string) =>
    [0, 45, 90, 135].map((angle) => (
      <React.Fragment key={angle}>
        {shape(x - 0.06 * d, y - d / 2, 0.12 * d, d, 0.06 * d, color, angle)}
      </React.Fragment>
    ));
  const cy = 145;
  const art = () => {
    switch (id) {
      case 0:
        return (
          <>
            {dot(105, 121, 180, yellow)}
            {star(237, 63, 40, paper)}
            {shape(145, 130, 115, 19, 10, paper, -29)}
            {face(214, 123, 72, 16)}
            {[ink, paper, mint].map((color, i) => (
              <View key={i}>
                {dot(i * 48, 262 + i * 50, 218, color)}
                {dot(196 + i * 41, 292 + i * 54, 215, color)}
                {dot(330, 243 + i * 61, 206, color)}
              </View>
            ))}
          </>
        );
      case 1:
        return (
          <>
            {shape(149, 149, 17, 182, 8, ink, 6)}
            {shape(31, 254, 128, 53, 28, mint, 26)}
            {shape(144, 249, 130, 54, 27, mint, -32)}
            {shape(65, 275, 86, 6, 3, ink, 26)}
            {shape(148, 269, 87, 6, 3, ink, -32)}
            {star(31, 28, 42, paper)}
            {star(290, 233, 36, ink)}
            {dot(280, 30, 16, ink)}
            {Array.from({ length: 10 }, (_, i) => (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  width: side,
                  height: side,
                  top: -21 * u,
                  transform: [{ rotate: i * 36 + 8 + 'deg' }],
                }}
              >
                {shape(132, 27, 56, 84, 32, i % 2 ? yellow : paper, 10)}
              </View>
            ))}
            {face(160, 139, 115, -13)}
          </>
        );
      case 2:
        return (
          <>
            {[ink, orange, paper, blue, ink].map((c, i) => (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  left: (16 + 25 * i) * u,
                  top: (20 + 25 * i) * u,
                  width: (288 - 50 * i) * u,
                  height: 320 * u,
                  borderTopLeftRadius: (144 - 25 * i) * u,
                  borderTopRightRadius: (144 - 25 * i) * u,
                  backgroundColor: c,
                }}
              />
            ))}
            {dot(160, 210, 124, mint)}
            {face(160, 210, 94, 12)}
            {star(285, 45, 42, paper)}
            {star(35, 32, 44, ink)}
          </>
        );
      case 3:
        return (
          <>
            {dot(162, 156, 241, violet)}
            {star(40, 65, 55, paper)}
            {star(271, 216, 36, ink)}
            {[95, 143, 191].map((x) => (
              <React.Fragment key={x}>{shape(x, 200, 19, 115, 10, yellow, 18)}</React.Fragment>
            ))}
            {dot(157, 125, 154, paper)}
            {face(157, 125, 125, -10)}
            {shape(5, 145, 310, 66, 36, orange, -10)}
            {[0, 1, 2, 3, 4].map((i) => (
              <React.Fragment key={i}>{dot(50 + i * 55, 198 - i * 10, 24, ink)}</React.Fragment>
            ))}
          </>
        );
      case 4:
        return (
          <>
            {dot(160, cy, 200, mint)}
            {star(45, 51, 45, yellow)}
            {star(245, 258, 38, paper)}
            {shape(7, cy - 26, 306, 52, 26, paper, 27)}
            {shape(14, cy - 16, 292, 32, 16, violet, 27)}
            {face(171, 117, 104, 27)}
            {dot(70, 209, 53, orange)}
            {dot(259, 74, 33, pink)}
          </>
        );
      default:
        return (
          <>
            {dot(160, 153, 277, yellow)}
            {[0, 1, 2, 3].map((i) => (
              <React.Fragment key={i}>
                {shape(80 * i, 254 - 43 * i, 81, 200, 0, ink)}
                {shape(80 * i, 254 - 43 * i, 81, 11, 0, paper)}
              </React.Fragment>
            ))}
            {star(249, 64, 61, orange)}
            {dot(44, 164, 32, orange)}
            {dot(116, 147, 128, orange)}
            {face(116, 147, 97, -22)}
          </>
        );
    }
  };
  return <View style={{ width: side, height: side, overflow: 'hidden' }}>{art()}</View>;
}

const Poster = memo(function Poster({
  id,
  t,
  width,
  height,
}: {
  id: number;
  t: Theme;
  width: number;
  height: number;
}) {
  const [title, name, pigment] = editions[id];
  const color = pigment === 'dark' ? t.paper : t.ink;
  const side = Math.min(width, height * 0.69);
  const heading = Math.min(width * 0.26, height * 0.18);
  return (
    <View
      style={{
        width,
        height,
        alignItems: 'center',
        justifyContent: 'space-between',
        overflow: 'hidden',
        backgroundColor: t[pigment],
        borderRadius: 26,
        borderWidth: 2,
        borderColor: t.ink,
      }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          heavy,
          {
            alignSelf: 'stretch',
            color,
            paddingHorizontal: 15,
            fontSize: heading,
            letterSpacing: -heading * 0.017,
          },
        ]}
      >
        {title}
      </Text>
      <Print side={side} id={id} t={t} />
      <View
        style={[
          row,
          {
            minHeight: Math.min(65, height * 0.105),
            width: '100%',
            paddingHorizontal: 18,
            borderTopColor: color,
            borderTopWidth: 2,
            justifyContent: 'space-between',
          },
        ]}
      >
        <Text style={[heavy, { fontSize: Math.min(20, height * 0.041), color }]}>{name}</Text>
        <View style={[row, { gap: 2 }]}>
          {[3, 1, 2, 4, 4, 2, 3, 1, 4, 2, 1, 2].map((w, i) => (
            <View
              key={i}
              style={{ width: w, height: Math.min(height * 0.054, 28), backgroundColor: color }}
            />
          ))}
        </View>
        <Text style={[mono, { fontSize: 14, color }]}>
          0{id + 1} / 0{editions.length}
        </Text>
      </View>
    </View>
  );
});

const actions: Vote[] = ['pass', 'save', 'like'];
const labels = {
  pass: ['←  略过', 'PASS', 'orange'],
  save: ['↑  珍藏', 'SUPER', 'yellow'],
  like: ['喜欢  →', 'LIKE', 'mint'],
} as const;
const point = ({ nativeEvent: e }: GestureResponderEvent): Sample => ({
  x: e.pageX,
  y: e.pageY,
  t: e.timestamp,
});

function Stack({ theme: t, deck, onDeal }: ToyProps & { deck: Deck; onDeal: (vote: Vote) => void }) {
  const { width, height, onLayout, ready } = useSurface();
  const [stamp, setStamp] = useState<Vote>('save');
  const [pos] = useState(() => new Animated.ValueXY());
  const [progress] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(1));
  const start = useRef<Sample | null>(null);
  const animation = useRef<{ driver: Animated.CompositeAnimation; choice?: Vote } | null>(null);
  useEffect(
    () => () => {
      const active = animation.current;
      animation.current = null;
      active?.driver.stop();
      lift.stopAnimation();
    },
    [lift],
  );

  const w = Math.max(1, Math.min(width * 0.915, height * 0.81));
  const h = Math.max(1, Math.min(height * 0.95, w * 1.5));
  // Invalidate before stopping: a late native callback must not consume the next vote.
  function finishMotion() {
    const active = animation.current;
    if (!active) return;
    animation.current = null;
    active.driver.stop();
    pos.setValue({ x: 0, y: 0 });
    progress.setValue(0);
    lift.setValue(1);
    if (active.choice) onDeal(active.choice);
  }
  function settle() {
    start.current = null;
    const driver = Animated.parallel([
      Animated.spring(pos, { ...spring, toValue: { x: 0, y: 0 } }),
      Animated.spring(progress, { ...spring, toValue: 0 }),
      Animated.spring(lift, { ...spring, toValue: 1 }),
    ]);
    animation.current = { driver };
    driver.start();
  }
  function fling(choice: Vote, dx = 0, dy = 0, speed = 0) {
    start.current = null;
    finishMotion();
    setStamp(choice);
    const { x, y, duration } = throwTo(choice, width, height, dx, dy, speed);
    const driver = Animated.parallel([
      Animated.timing(progress, { toValue: 1, duration: 145, useNativeDriver: true }),
      Animated.timing(pos, {
        toValue: { x, y },
        duration,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    animation.current = { driver, choice };
    driver.start(({ finished }) => {
      if (finished && animation.current?.driver === driver) finishMotion();
    });
  }
  function drag(e: GestureResponderEvent, end: boolean) {
    if (!start.current) return;
    const move = pull(start.current, point(e), w);
    pos.setValue({ x: move.dx, y: move.dy });
    progress.setValue(move.amount);
    if (move.action !== stamp) setStamp(move.action);
    if (!end) return;
    start.current = null;
    if (move.commit) fling(move.action, move.dx, move.dy, move.speed);
    else settle();
  }
  const fade = (from: number, to: number) =>
    progress.interpolate({
      inputRange: [0, 1],
      outputRange: [from, to],
      extrapolate: 'clamp',
    });
  return (
    <View style={{ flex: 1 }}>
      <View
        style={[center, { flex: 1, marginBottom: 30 }]}
        onLayout={onLayout}
        onStartShouldSetResponder={() => ready && !start.current}
        onResponderGrant={(e) => {
          finishMotion();
          start.current = point(e);
          Animated.spring(lift, { ...spring, toValue: 0.963 }).start();
        }}
        onResponderMove={(e) => drag(e, false)}
        onResponderRelease={(e) => drag(e, true)}
        onResponderTerminate={() => {
          if (start.current) settle();
        }}
      >
        {ready &&
          [2, 1, 0].map((depth) => {
            const id = deck.order[(deck.cursor + depth) % deck.order.length];
            const transform =
              depth === 0
                ? [
                    { translateX: pos.x },
                    { translateY: pos.y },
                    { scale: lift },
                    {
                      rotate: pos.x.interpolate({
                        inputRange: [-w * 0.55, w * 0.55],
                        outputRange: ['-25deg', '25deg'],
                        extrapolate: 'clamp',
                      }),
                    },
                  ]
                : [
                    { translateY: fade(15 * depth, 15 * (depth - 1)) },
                    { scale: fade(1 - 0.035 * depth, 1 - 0.035 * (depth - 1)) },
                    {
                      rotate: progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: depth === 2 ? ['-5deg', '4deg'] : ['4deg', '0deg'],
                      }),
                    },
                  ];
            return (
              <Animated.View key={id} pointerEvents="none" style={{ position: 'absolute', transform }}>
                <Poster key={id} id={id} t={t} width={w} height={h} />
                {depth === 0 ? (
                  <Animated.View
                    style={[
                      center,
                      {
                        position: 'absolute',
                        top: h * (stamp === 'save' ? 0.36 : 0.28),
                        left: w * 0.11,
                        width: w * 0.78,
                        borderWidth: 6,
                        borderRadius: 18,
                        paddingVertical: 6,
                        backgroundColor: t[labels[stamp][2]],
                        borderColor: t.ink,
                        opacity: fade(0, 1),
                        transform: [
                          {
                            translateX: pos.x.interpolate({
                              inputRange: [-w * 0.25, w * 0.25],
                              outputRange: [w * 0.16, -w * 0.16],
                              extrapolate: 'clamp',
                            }),
                          },
                          { rotate: stamp === 'pass' ? '13deg' : '-13deg' },
                          { scale: fade(0.65, 1) },
                        ],
                      },
                    ]}
                  >
                    <Text style={[heavy, { fontSize: w * 0.185, letterSpacing: -1, color: t.ink }]}>
                      {labels[stamp][1]}
                    </Text>
                  </Animated.View>
                ) : (
                  <Animated.View
                    style={{
                      position: 'absolute',
                      width: w,
                      height: h,
                      borderRadius: 26,
                      borderWidth: 2,
                      borderColor: t.ink,
                      backgroundColor: t[editions[id][2]],
                      opacity: depth === 2 ? 1 : fade(1, 0),
                    }}
                  />
                )}
              </Animated.View>
            );
          })}
      </View>
      <View style={[row, { gap: 9, height: 72 }]}>
        {actions.map((action) => {
          const [name, , paint] = labels[action];
          return (
            <Pressable
              key={action}
              accessibilityRole="button"
              accessibilityLabel={name}
              onPress={() => fling(action)}
              style={({ pressed }) => [
                center,
                {
                  backgroundColor: t[paint],
                  flex: 1,
                  gap: 3,
                  height: 66,
                  borderRadius: 22,
                  borderColor: '#00000024',
                  borderBottomWidth: pressed ? 0 : 5,
                  transform: [{ translateY: pressed ? 4 : 0 }],
                },
              ]}
            >
              <Text style={[heavy, { fontSize: 17, color: t.ink }]}>{name}</Text>
              <Text style={[mono, { fontSize: 14, color: t.ink }]}>
                {String(deck.votes[action]).padStart(2, '0')}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Cards(props: ToyProps) {
  const [deck, setDeck] = useState(() => deal(props.seed));
  return <Stack {...props} deck={deck} onDeal={(v) => setDeck((d) => vote(d, v))} />;
}
