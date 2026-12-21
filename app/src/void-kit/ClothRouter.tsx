import React, { useEffect, useMemo, useRef } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MagicClothProps } from '../host/registry';
import { fakeDelay } from './fakeDelay';
import { createMemoryStore, useMemoryStore } from './memoryStore';
import { createSeededRng } from './seededRng';

type Layer = 'popover' | 'drawer' | 'modal' | 'loading';
type Values = Record<string, unknown>;
export interface ScreenProps<Route extends string, Data> {
  data: Data;
  shared: Values;
  update: (change: Values | ((current: Values) => Values)) => void;
  navigate: (route: Route) => void;
  back: () => void;
  overlay: Layer | null;
  show: (kind: Layer | null) => void;
  load: (change: Values) => void;
}

interface RouterProps<R extends string, D> extends MagicClothProps {
  screens: Record<R, React.ComponentType<ScreenProps<R, D>>>;
  data: D;
  tabs: Partial<Record<R, string>>;
  initial: R;
  accent: string;
  customTabs?: boolean;
  initialize?: (seed: number, start: R) => Values;
  backgrounds?: Partial<Record<R, string>>;
}

export function ClothRouter<R extends string, D>(props: RouterProps<R, D>) {
  const { seed, resetNonce, screens, initialRoute, initial, data, tabs, accent, onInteractionStep } =
    props;
  const start = initialRoute && Object.hasOwn(screens, initialRoute) ? (initialRoute as R) : initial;
  const store = useMemo(
    () =>
      createMemoryStore(
        () => ({
          stack: [start],
          shared: props.initialize?.(seed, start) ?? ({} as Values),
          overlay: null as Layer | null,
        }),
        seed,
      ),
    [seed, resetNonce, start],
  );
  const state = useMemoryStore(store);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [store],
  );
  const route = state.stack[state.stack.length - 1];
  const Screen: React.ComponentType<ScreenProps<R, D>> = screens[route];
  function show(overlay: Layer | null) {
    generation.current++;
    onInteractionStep?.();
    store.setState((s) => ({ ...s, overlay }));
  }
  function navigate(next: R) {
    generation.current++;
    onInteractionStep?.();
    store.setState((s) => ({ ...s, stack: tabs[next] ? [next] : [...s.stack, next], overlay: null }));
  }
  function back() {
    if (store.getState().overlay) return show(null);
    generation.current++;
    onInteractionStep?.();
    store.setState((s) => ({ ...s, stack: s.stack.length > 1 ? s.stack.slice(0, -1) : [initial] }));
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!state.overlay && state.stack.length === 1 && route === initial) return false;
      back();
      return true;
    });
    return () => subscription.remove();
  });
  function load(change: Values) {
    show('loading');
    const id = generation.current;
    void fakeDelay(480, createSeededRng(seed + id), 0.15).then(() => {
      if (generation.current === id) {
        store.setState((s) => ({ ...s, shared: { ...s.shared, ...change }, overlay: null }));
      }
    });
  }
  const update: ScreenProps<R, D>['update'] = (change) => {
    onInteractionStep?.();
    store.setState((s) => ({
      ...s,
      shared: { ...s.shared, ...(typeof change === 'function' ? change(s.shared) : change) },
    }));
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: props.backgrounds?.[route] ?? 'white' }}>
      <View style={{ flex: 1 }}>
        <Screen
          key={resetNonce}
          {...{ data, shared: state.shared, update, navigate, back, overlay: state.overlay, show, load }}
        />
      </View>
      {!props.customTabs && tabs[route] && (
        <View style={{ flexDirection: 'row' }}>
          {(Object.keys(tabs) as R[]).map((tab) => (
            <Pressable key={tab} onPress={() => navigate(tab)} style={{ flex: 1, paddingVertical: 14 }}>
              <Text style={{ textAlign: 'center', color: route === tab ? accent : '#555' }}>
                {tabs[tab]}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {state.overlay === 'loading' && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ padding: 32, backgroundColor: '#242424AA', borderRadius: 8 }}>
            <ActivityIndicator size="large" color="white" />
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
