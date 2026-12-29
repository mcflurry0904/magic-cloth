import React, { memo, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { clamp, spring } from '../engine/motion';
import { center, heavy, mono, row, type Theme } from '../theme';
import type { ToyProps } from '../types';
import {
  comboTicks,
  freshRound,
  hit,
  multiplier,
  sockets,
  tick,
  ticksPerSecond,
  type Arcade,
  type Target,
} from './whackModel';

const payTable = [
  ['mint', '+10'],
  ['gold', '+30'],
  ['bolt', '连点×2'],
  ['trap', '−15'],
] as const;

function Gem({
  kind,
  size,
  theme: t,
  armed = false,
}: {
  kind: Target;
  size: number;
  theme: Theme;
  armed?: boolean;
}) {
  const color = { mint: t.mint, gold: t.yellow, bolt: t.violet, trap: '#FF494C' }[kind];
  const r = size * (kind === 'gold' || kind === 'mint' ? 0.5 : 0.27);
  const side = Math.round(size * 0.075);
  return (
    <View style={{ width: size, height: size, borderRadius: r, backgroundColor: color }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0000003D', borderRadius: r }]} />
      <View
        style={[
          center,
          {
            flex: 1,
            marginBottom: side,
            borderRadius: r,
            backgroundColor: color,
            borderWidth: size * 0.04,
            borderColor: '#FFFFFF44',
          },
        ]}
      >
        {kind === 'mint' && (
          <>
            <View style={[row, { gap: size * 0.11 }]}>
              {[0, 1].map((i) => (
                <View
                  key={i}
                  style={{
                    width: size * 0.115,
                    height: size * 0.22,
                    borderRadius: size,
                    backgroundColor: t.ink,
                  }}
                />
              ))}
            </View>
            <View
              style={{
                width: size * 0.36,
                height: size * 0.13,
                marginTop: size * 0.06,
                borderBottomLeftRadius: size,
                borderBottomRightRadius: size,
                backgroundColor: t.ink,
              }}
            />
          </>
        )}
        {kind === 'gold' && (
          <View
            style={[
              center,
              {
                width: size * 0.74,
                height: size * 0.74,
                borderWidth: size * 0.04,
                borderColor: '#B47813',
                borderRadius: size,
              },
            ]}
          >
            <Text style={[heavy, { color: t.ink, fontSize: size * 0.51, lineHeight: size * 0.63 }]}>★</Text>
          </View>
        )}
        {kind === 'bolt' && (
          <>
            <Text style={[mono, { fontSize: size * 0.45, color: t.ink }]}>{armed ? '1' : '2'}</Text>
            <View style={[row, { gap: size * 0.045 }]}>
              {[0, 1].map((i) => (
                <View
                  key={i}
                  style={{
                    width: size * 0.18,
                    height: size * 0.07,
                    borderRadius: 3,
                    backgroundColor: armed && !i ? t.paper : t.ink,
                  }}
                />
              ))}
            </View>
          </>
        )}
        {kind === 'trap' &&
          [-45, 45].map((angle) => (
            <View
              key={angle}
              style={{
                position: 'absolute',
                width: size * 0.66,
                height: size * 0.155,
                backgroundColor: t.ink,
                borderRadius: 8,
                transform: [{ rotate: angle + 'deg' }],
              }}
            />
          ))}
      </View>
    </View>
  );
}

function Pop({ children }: { children: React.ReactNode }) {
  const [value] = useState(() => new Animated.Value(0.56));
  useEffect(() => {
    const animation = Animated.spring(value, { ...spring, toValue: 1 });
    animation.start();
    return () => animation.stop();
  }, [value]);
  return <Animated.View style={{ transform: [{ scale: value }] }}>{children}</Animated.View>;
}

function Feedback({ text, color }: { text: string; color: string }) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(value, { toValue: 1, duration: 730, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [value]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        heavy,
        {
          position: 'absolute',
          fontSize: 25,
          textShadowColor: '#111111',
          textShadowRadius: 6,
          color,
          opacity: value.interpolate({ inputRange: [0, 0.16, 0.73, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [5, -50] }) }],
        },
      ]}
    >
      {text}
    </Animated.Text>
  );
}

const Field = memo(function Field({
  field,
  wave,
  armed,
  response,
  theme: t,
  size,
  strike,
}: {
  field: Arcade['field'];
  wave: number;
  armed: boolean;
  response: Arcade['response'];
  theme: Theme;
  size: number;
  strike: (index: number) => void;
}) {
  const [shake] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!response?.miss) return;
    shake.setValue(0);
    const animation = Animated.timing(shake, { toValue: 1, duration: 310, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [response, shake]);
  return (
    <Animated.View
      style={{
        flex: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        transform: [
          {
            translateX: shake.interpolate({
              inputRange: [0, 0.15, 0.32, 0.5, 0.73, 1],
              outputRange: [0, -9, 8, -6, 4, 0],
            }),
          },
        ],
      }}
    >
      {sockets.map((i) => {
        const kind = field[i];
        const show = response?.index === i;
        return (
          <Pressable
            key={i}
            // The gem can disappear on press-in. Keep touch-up on its persistent socket.
            pointerEvents="box-only"
            accessibilityRole="button"
            accessibilityLabel={
              kind ? { mint: '笑脸', trap: '红叉', gold: '金星', bolt: '双击' }[kind] : '空位'
            }
            onPressIn={() => strike(i)}
            style={({ pressed }) => [
              center,
              {
                width: '33.33333%',
                height: '25%',
                zIndex: show ? 1 : 0,
                transform: [{ scale: pressed ? 0.91 : 1 }],
              },
            ]}
          >
            <View
              style={[
                center,
                {
                  width: size,
                  height: size,
                  borderRadius: size * 0.34,
                  backgroundColor: '#11111D',
                  borderBottomWidth: 3,
                  borderColor: '#FFFFFF29',
                },
              ]}
            >
              {kind ? (
                <Pop key={wave}>
                  <Gem kind={kind} size={size * 0.9} theme={t} armed={armed} />
                </Pop>
              ) : (
                <View
                  style={{
                    width: size * 0.17,
                    height: size * 0.17,
                    borderRadius: size,
                    borderColor: '#FFFFFF24',
                    borderWidth: 3,
                  }}
                />
              )}
            </View>
            {show && (
              <Feedback
                key={response.serial}
                text={response.text}
                color={response.miss ? '#FF7373' : t.paper}
              />
            )}
          </Pressable>
        );
      })}
    </Animated.View>
  );
});

export function Whack({ seed, theme: t, height, width, paused }: ToyProps) {
  const [game, setGame] = useState(() => ({ ...freshRound(seed), delta: 0 }));
  const { active, points, best, left, combo, fuse, field, wave, armed, response, delta } = game;
  const strike = React.useCallback((index: number) => {
    if (paused) return;
    setGame((previous) => {
      const next = hit(previous, index);
      return { ...next, delta: next.points - previous.points };
    });
  }, [paused]);
  useEffect(() => {
    if (!active || paused) return;
    const timer = setInterval(() => {
      setGame((s) => ({ ...tick(s), delta: s.delta }));
    }, 1000 / ticksPerSecond);
    return () => clearInterval(timer);
  }, [active, paused]);
  const top = clamp(height * 0.155, 72, 100);
  const bottom = clamp(height * 0.09, 40, 58);
  const size = Math.min((width - 26) / 3, (height - top - bottom - 58) / 4) * 0.91;
  return (
    <View style={{ flex: 1, gap: 10 }}>
      <View
        style={[row, { height: top, borderRadius: 24, backgroundColor: t.yellow, paddingHorizontal: 20 }]}
      >
        <View style={{ flex: 1 }}>
          <View style={[row, { gap: 8 }]}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[heavy, { fontSize: 13, color: t.ink }]}>
              得分
            </Text>
            {delta !== 0 && (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  mono,
                  {
                    flexShrink: 1,
                    width: 54,
                    fontSize: 15,
                    textAlign: 'center',
                    borderRadius: 8,
                    color: t.paper,
                    backgroundColor: delta > 0 ? t.ink : '#AD2433',
                  },
                ]}
              >
                {delta > 0 ? '+' + delta : '−' + Math.abs(delta)}
              </Text>
            )}
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[mono, { fontSize: top * 0.44, color: t.ink, letterSpacing: -1.8 }]}
          >
            {String(points).padStart(4, '0')}
          </Text>
        </View>
        <View style={{ flex: 0.72 }}>
          <Text style={[heavy, { fontSize: 13, color: t.ink }]}>最高分</Text>
          <Text style={[mono, { fontSize: 22, color: t.ink }]}>{best}</Text>
        </View>
        <View
          style={[
            center,
            {
              width: 78,
              height: top * 0.64,
              borderRadius: 19,
              backgroundColor: left <= ticksPerSecond * 5 ? '#C32E39' : t.ink,
            },
          ]}
        >
          <Text style={[mono, { color: t.paper, fontSize: 25 }]}>{Math.ceil(left / ticksPerSecond)}s</Text>
        </View>
      </View>
      <View
        style={{
          flex: 1,
          paddingHorizontal: 13,
          paddingBottom: 12,
          borderRadius: 27,
          backgroundColor: t.dark,
        }}
      >
        <View style={[row, { height: 36, paddingHorizontal: 5, gap: 10 }]}>
          <Text style={[heavy, { color: t.paper, fontSize: 14 }]}>
            {!active && left ? '点亮块开局' : '连击  ' + combo}
          </Text>
          <View style={{ flex: 1, backgroundColor: '#FFFFFF22', height: 9, borderRadius: 6 }}>
            <View
              style={{
                height: 9,
                width: `${(fuse / comboTicks) * 100}%`,
                backgroundColor: t.mint,
                borderRadius: 6,
              }}
            />
          </View>
          <Text style={[mono, { color: t.yellow, fontSize: 19 }]}>×{multiplier(combo)}</Text>
        </View>
        <Field {...{ field, wave, armed, response, size }} theme={t} strike={strike} />
        {left === 0 && (
          <View style={[StyleSheet.absoluteFill, center, { backgroundColor: '#12121CED', borderRadius: 27 }]}>
            <Gem kind="gold" size={84} theme={t} />
            <Text style={[heavy, { color: t.paper, fontSize: 23, marginVertical: 18 }]}>
              时间到！　{points} 分
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setGame({ ...freshRound(seed, best, game.round + 1), delta: 0 })}
              style={({ pressed }) => [
                center,
                { width: 165, height: 54, backgroundColor: pressed ? t.paper : t.mint, borderRadius: 27 },
              ]}
            >
              <Text style={[heavy, { color: t.ink, fontSize: 18 }]}>再来一局</Text>
            </Pressable>
          </View>
        )}
      </View>
      <View
        style={[
          row,
          { height: bottom, justifyContent: 'space-evenly', backgroundColor: t.paper, borderRadius: 18 },
        ]}
      >
        {payTable.map(([kind, label]) => (
          <View key={kind} style={[row, { gap: 4 }]}>
            <Gem kind={kind} size={width < 340 ? 21 : 26} theme={t} />
            <Text style={[heavy, { color: t.ink, fontSize: width < 340 ? 12 : 15 }]}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
