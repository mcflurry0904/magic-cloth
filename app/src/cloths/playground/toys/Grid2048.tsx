import React, { useEffect, useMemo, useReducer, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { Key } from '../components/Key';
import { clamp, spring } from '../engine/motion';
import { center, heavy, mono, row, type Theme } from '../theme';
import type { ToyProps } from '../types';
import { blocked, playGrid, startGrid, type GridAction, type GridState } from './gridModel';

type Touch = { nativeEvent: { pageX: number; pageY: number } };

export function gridControls(dispatch: (action: GridAction) => void, lean: (x: number, y: number) => void) {
  let start: Touch['nativeEvent'] | null = null;
  function cancel() {
    start = null;
    lean(0, 0);
  }
  return {
    onStartShouldSetResponder: () => true,
    onResponderGrant({ nativeEvent: { pageX, pageY } }: Touch) {
      start = { pageX, pageY };
    },
    onResponderMove({ nativeEvent: { pageX, pageY } }: Touch) {
      if (!start) return;
      lean(clamp((pageX - start.pageX) / 12, -7, 7), clamp((pageY - start.pageY) / 12, -7, 7));
    },
    onResponderTerminate: cancel,
    onResponderRelease({ nativeEvent: { pageX, pageY } }: Touch) {
      if (!start) return;
      const x = pageX - start.pageX,
        y = pageY - start.pageY;
      cancel();
      if (Math.max(Math.abs(x), Math.abs(y)) < 18) return;
      const horizontal = Math.abs(x) > Math.abs(y);
      dispatch({ type: 'swipe', direction: horizontal ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down' });
    },
  };
}

function paint(t: Theme, level: number) {
  return [t.mint, t.yellow, t.orange, t.blue, t.pink, t.violet][(level - 1) % 6];
}

function Tile({ value, size, theme: t }: { value: number; size: number; theme: Theme }) {
  const color = paint(t, Math.log2(value));
  const raised = value >= 128;
  return (
    <View
      style={[
        center,
        {
          width: size,
          height: size,
          backgroundColor: color,
          borderRadius: size * 0.21,
          borderBottomWidth: size * 0.07,
          borderBottomColor: '#00000030',
          borderTopWidth: 2,
          borderTopColor: '#FFFFFF66',
        },
      ]}
    >
      <View
        style={[
          center,
          {
            width: '88%',
            height: '88%',
            borderRadius: size * 0.16,
            backgroundColor: raised ? t.ink : 'transparent',
          },
        ]}
      >
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[
            heavy,
            {
              color: raised ? color : t.ink,
              fontSize: size * (value >= 1000 ? 0.32 : value >= 100 ? 0.42 : 0.56),
              letterSpacing: -size * 0.018,
              fontVariant: ['tabular-nums'],
            },
          ]}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

const slots = Array.from({ length: 16 }, (_, i) => i);

function Board({ state, side, theme: t }: { state: GridState; side: number; theme: Theme }) {
  const {
    animation,
    turn: { cells },
  } = state;
  const [progress] = useState(() => new Animated.Value(animation ? 0 : 1));
  useEffect(() => {
    if (!animation) return;
    const movement = Animated.timing(progress, {
      toValue: 1,
      easing: Easing.linear,
      duration: 300,
      useNativeDriver: true,
      isInteraction: false,
    });
    movement.start();
    return () => movement.stop();
  }, [progress, animation]);

  const gap = side * 0.022,
    step = (side - gap) / 4,
    size = step - gap;
  const x = (i: number) => (i % 4) * step;
  const y = (i: number) => Math.floor(i / 4) * step;
  const place = (i: number) => ({
    position: 'absolute' as const,
    left: gap + x(i),
    top: gap + y(i),
  });
  const travel = (delta: number) =>
    progress.interpolate({
      inputRange: [0, 0.28, 0.44, 1],
      outputRange: [delta, delta * 0.16, 0, 0],
    });
  const disappear = progress.interpolate({ inputRange: [0, 0.38, 0.44, 1], outputRange: [1, 1, 0, 0] });
  const bump = progress.interpolate({
    inputRange: [0, 0.38, 0.57, 0.78, 1],
    outputRange: [0, 0, 1.16, 0.97, 1],
  });
  const spawn = progress.interpolate({ inputRange: [0, 0.46, 0.8, 1], outputRange: [0, 0, 1.05, 1] });

  return (
    <>
      {slots.map((i) => (
        <View
          key={i}
          style={[
            place(i),
            center,
            {
              width: size,
              height: size,
              borderRadius: size * 0.21,
              backgroundColor: '#FFFFFF14',
              borderTopWidth: 3,
              borderColor: '#0000002B',
            },
          ]}
        >
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF29' }} />
        </View>
      ))}
      {/* Old faces slide together before the higher denomination pops into view. */}
      {animation?.paths.map(({ from, to, value }) => (
        <Animated.View
          key={'tile' + from}
          style={[
            place(to),
            {
              opacity: animation.merged.includes(to) ? disappear : 1,
              transform: [{ translateX: travel(x(from) - x(to)) }, { translateY: travel(y(from) - y(to)) }],
            },
          ]}
        >
          <Tile value={value} size={size} theme={t} />
        </Animated.View>
      ))}
      {(animation ? [...animation.merged, animation.spawn] : slots).map(
        (i) =>
          cells[i] > 0 && (
            <Animated.View
              key={'new' + i}
              style={[
                place(i),
                {
                  transform: [{ scale: !animation ? 1 : i === animation.spawn ? spawn : bump }],
                },
              ]}
            >
              <Tile value={cells[i]} size={size} theme={t} />
            </Animated.View>
          ),
      )}
    </>
  );
}

export function Grid2048({ seed, width, height, theme: t }: ToyProps) {
  const [game, dispatch] = useReducer(playGrid, seed, startGrid);
  const { turn, previous, best, bestMoves } = game;
  const offset = useMemo(() => new Animated.ValueXY(), []);
  useEffect(() => () => offset.stopAnimation(), [offset]);
  const controls = useMemo(
    () =>
      gridControls(dispatch, (x, y) => {
        if (x || y) offset.setValue({ x, y });
        else Animated.spring(offset, { ...spring, toValue: { x: 0, y: 0 } }).start();
      }),
    [offset],
  );
  const gain = turn.score - (previous?.score ?? turn.score);
  const peak = Math.max(...turn.cells);
  const over = blocked(turn.cells);
  const header = Math.min(height * 0.16, 104);
  const button = clamp(height * 0.095, 44, 64);
  const meter = clamp(height * 0.12, 54, 80);
  const side = Math.max(1, Math.min(width, height - header - meter - button - 18));
  return (
    <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <View style={{ backgroundColor: t.dark, borderRadius: 28, alignItems: 'center' }}>
        <View style={[row, { width: '100%', height: header, paddingHorizontal: 18, gap: 10 }]}>
          {[
            { label: '得分', n: turn.score, color: t.yellow },
            { label: '步数', n: turn.moves, color: t.paper },
            { label: best ? '最佳 · ' + bestMoves + ' 步' : '最佳', n: best, color: t.mint },
          ].map(({ label, n, color }, i) => (
            <View key={i} style={{ flex: i === 0 ? 1.4 : 1, gap: 4 }}>
              <View style={[row, { gap: 6 }]}>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[heavy, { color: t.paper, fontSize: 13, flexShrink: 1 }]}
                >
                  {label}
                </Text>
                {i === 0 && gain > 0 && (
                  <Text style={[mono, { color: t.yellow, fontSize: 14 }]}>+{gain}</Text>
                )}
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  mono,
                  {
                    color,
                    fontSize: header * 0.38,
                    letterSpacing: -1,
                  },
                ]}
              >
                {String(n).padStart(i === 1 ? 2 : 4, '0')}
              </Text>
            </View>
          ))}
        </View>
        <View {...controls} style={{ width: side, height: side }}>
          <Animated.View pointerEvents="none" style={{ flex: 1, transform: offset.getTranslateTransform() }}>
            {/* Each swipe commits immediately. A new turn replaces the old timeline. */}
            <Board key={turn.moves} state={game} side={side} theme={t} />
          </Animated.View>
        </View>
      </View>
      <View
        style={{
          height: meter,
          backgroundColor: over ? t.orange : t.paper,
          borderRadius: 20,
          paddingHorizontal: 16,
          justifyContent: 'center',
          gap: 7,
        }}
      >
        <View style={row}>
          <Text style={[heavy, { flex: 1, fontSize: 16, color: t.ink }]}>
            {over ? '没有空位了，试试撤回' : peak >= 2048 ? '达成 2048！' : '最高方块  ' + peak}
          </Text>
          <Text style={[mono, { color: t.ink, fontSize: 15 }]}>
            {peak >= 2048 ? 'MAX ' + peak : '→ 2048'}
          </Text>
        </View>
        <View style={[row, { gap: 4 }]}>
          {Array.from({ length: 11 }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 11,
                borderRadius: 4,
                backgroundColor: 2 ** (i + 1) <= peak ? paint(t, i + 1) : t.line,
              }}
            />
          ))}
        </View>
      </View>
      <View style={[row, { gap: 10 }]}>
        <Key
          theme={t}
          style={{ height: button }}
          color={t.blue}
          label="←  撤回一步"
          disabled={!previous}
          onPress={() => dispatch({ type: 'undo' })}
        />
        <Key
          theme={t}
          style={{ height: button }}
          color={t.yellow}
          label="↺  重新开局"
          onPress={() => dispatch({ type: 'restart' })}
        />
      </View>
    </View>
  );
}
