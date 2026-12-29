import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, Text, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MagicClothDefinition, MagicClothProps } from '../../host/registry';
import { PopupOverlay } from '../../void-kit/PopupOverlay';
import { BurstLayer, type BurstHandle } from './components/BurstLayer';
import { Mark } from './components/Mark';
import { Hub } from './components/Hub';
import { interruptions } from './engine/chaos';
import { clamp, gesture, streak, type Sample } from './engine/motion';
import { center, heavy, mono, palette, row, themeFor, themes } from './theme';
import { legend, resolveRoute, routes, type Route, type Toy, type ToyProps } from './types';

import { Canvas } from './toys/Canvas';
import { Pads } from './toys/Pads';
import { Whack } from './toys/Whack';
import { Cards } from './toys/Cards';
import { Grid2048 } from './toys/Grid2048';
import { Fidget } from './toys/Fidget';
import { Bloom } from './toys/Bloom';

const screens: Record<Toy, React.ComponentType<ToyProps>> = {
  canvas: Canvas,
  pads: Pads,
  whack: Whack,
  cards: Cards,
  grid2048: Grid2048,
  fidget: Fidget,
  bloom: Bloom,
};

const Panel = memo(function Panel({
  route,
  open,
  ...props
}: ToyProps & {
  route: Route;
  open: (to: Route) => void;
}) {
  if (route === 'hub') return <Hub {...props} open={open} />;
  const Screen = screens[route];
  return <Screen {...props} />;
});

function sample({ nativeEvent: e }: GestureResponderEvent): Sample {
  return { x: e.pageX, y: e.pageY, t: e.timestamp };
}

function Toybox({ seed, initialRoute, params, showChrome, onInteractionStep }: MagicClothProps) {
  const [route, go] = useState(() => resolveRoute(initialRoute));
  const [t, setTheme] = useState(() => themeFor(params?.theme));
  const [chaos, setChaos] = useState(params?.chaos === '1');
  const [paused, setPaused] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const [steps, setSteps] = useState(0);
  const [meter, setMeter] = useState('');
  const [box, measure] = useState({ width: 0, height: 0 });
  const down = useRef<Sample | null>(null);
  const chain = useRef({ last: 0, count: 0 });
  const fx = useRef<BurstHandle>(null);
  const colors = useMemo(() => palette(t), [t]);
  const rules = useMemo(() => interruptions(seed, chaos), [seed, chaos]);
  const home = route === 'hub';
  const [title, , english, guide] = legend[route];

  const open = React.useCallback((target: Route) => {
    down.current = null;
    chain.current = { last: 0, count: 0 };
    go(target);
    setMeter('');
  }, []);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (home) return false;
      open('hub');
      return true;
    });
    return () => subscription.remove();
  }, [home, open]);

  function finish(e: GestureResponderEvent) {
    const start = down.current;
    down.current = null;
    if (!start) return;
    const end = sample(e);
    const action = gesture(start, end);
    const count = streak(chain.current.last, end.t, chain.current.count);
    chain.current = { last: end.t, count };
    setMeter(action.label + (count > 1 ? ' ×' + count : ''));
    setSteps((n) => n + 1);
    onInteractionStep?.();
    fx.current?.fire(end.x, end.y, clamp(0.8 + action.speed * 0.2 + action.ms / 1200, 0.8, 1.7));
  }

  function reset() {
    open(route);
    setSteps(0);
    setEpoch((n) => n + 1);
  }
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View
          style={[row, { height: 78, paddingLeft: 17, paddingRight: showChrome ? 50 : 13, gap: 5 }]}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[heavy, { fontSize: home ? 34 : 26, letterSpacing: home ? -1.5 : 0, color: t.ink }]}
            >
              {home ? 'Toybox' : title}
            </Text>
            <View style={[row, { gap: 7, height: 19 }]}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[mono, { fontSize: 12, color: t.muted }]}>
                {home ? '掌上触觉游乐场' : english}
              </Text>
              {!home && (
                <View
                  style={{
                    flexShrink: 1,
                    borderRadius: 6,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    backgroundColor: meter ? t.yellow : t.line,
                  }}
                >
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[mono, { fontSize: 12, color: t.ink }]}>
                    {meter || 'READY'}
                  </Text>
                </View>
              )}
            </View>
          </View>
          {['换色', '捣蛋', '复位'].map((label, i) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              hitSlop={{ top: 8, bottom: 8, left: 2, right: 2 }}
              accessibilityState={i === 1 ? { checked: chaos } : undefined}
              onPress={() => {
                if (i === 0) setTheme(themes[(themes.indexOf(t) + 1) % themes.length]);
                if (i === 1) {
                  setChaos(!chaos);
                  setSteps(0);
                }
                if (i === 2) reset();
              }}
              style={({ pressed }) => [
                center,
                {
                  backgroundColor: i === 1 && chaos ? t.orange : t.paper,
                  width: 47,
                  height: 50,
                  borderRadius: 16,
                  gap: 3,
                  transform: [{ scale: pressed ? 0.9 : 1 }],
                },
              ]}
            >
              <View style={[center, { height: 18 }]}>
                {i === 0 ? (
                  <View style={row}>
                    {colors.slice(0, 3).map((c) => (
                      <View key={c} style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: c }} />
                    ))}
                  </View>
                ) : i === 1 ? (
                  <View
                    style={{
                      width: 25,
                      borderRadius: 7,
                      padding: 2,
                      alignItems: chaos ? 'flex-end' : 'flex-start',
                      backgroundColor: chaos ? t.ink : t.line,
                    }}
                  >
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 6,
                        backgroundColor: chaos ? t.paper : t.muted,
                      }}
                    />
                  </View>
                ) : (
                  <Text style={[heavy, { fontSize: 20, lineHeight: 19, color: t.ink }]}>↺</Text>
                )}
              </View>
              <Text style={[heavy, { fontSize: 11, color: t.ink }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {!home && (
          <View style={[row, { height: 32, marginHorizontal: 18, gap: 7, paddingBottom: 7 }]}>
            <Mark route={route} size={19} theme={t} flat={t.ink} plate={t.bg} />
            <Text style={{ color: t.ink, fontSize: 14, fontWeight: '600' }}>{guide}</Text>
          </View>
        )}
        <View
          style={{ flex: 1, marginHorizontal: 14 }}
          onLayout={(e) => measure(e.nativeEvent.layout)}
          onTouchStart={(e) => {
            // A hub card only navigates, regardless of when its onPress fires.
            down.current = home ? null : sample(e);
          }}
          onTouchEnd={finish}
          onTouchCancel={() => {
            down.current = null;
          }}
        >
          {box.width > 0 && box.height > 0 && (
            <Panel
              key={route + epoch}
              route={route}
              open={open}
              seed={seed}
              paused={paused}
              theme={t}
              width={box.width}
              height={box.height}
            />
          )}
        </View>
        <View style={[row, { height: 78, paddingHorizontal: 8 }]}>
          {routes.map((id) => {
            const selected = id === route;
            const color = selected ? t.paper : t.ink;
            const plate = selected ? t.ink : t.bg;
            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={legend[id][0]}
                onPress={() => open(id)}
                style={({ pressed }) => [
                  center,
                  {
                    flex: 1,
                    height: 58,
                    borderRadius: 18,
                    gap: 4,
                    backgroundColor: plate,
                    transform: [{ scale: pressed ? 0.88 : 1 }],
                  },
                ]}
              >
                <Mark route={id} size={23} theme={t} flat={color} plate={plate} />
                <Text style={[heavy, { color, fontSize: 11 }]}>{legend[id][1]}</Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
      <BurstLayer key={epoch} ref={fx} colors={colors} seed={seed} />
      {chaos && (
        <PopupOverlay
          key={epoch}
          rules={rules}
          stepCount={steps}
          resetNonce={epoch}
          onVisibilityChange={setPaused}
        />
      )}
    </View>
  );
}

export const playgroundCloth: MagicClothDefinition = {
  id: 'playground',
  name: '掌上触觉游乐场',
  version: '1.0.0',
  defaultSeed: 42,
  description: '画丝带、戳灯阵、甩海报，指尖点开七件小玩具。',
  popups: [],
  Component: (props) => <Toybox key={props.seed + '/' + props.resetNonce} {...props} />,
};
