import React from 'react';
import type { GestureResponderEvent, LayoutChangeEvent } from 'react-native';

type Element = React.ReactElement<any>;
type Effect = () => void | (() => void);
type Deps = readonly unknown[] | undefined;

export function nodes(root: React.ReactNode): Element[] {
  const result: Element[] = [];
  React.Children.forEach(root, (child) => {
    if (React.isValidElement(child)) {
      const element = child as Element;
      result.push(element, ...nodes(element.props.children));
    }
  });
  return result;
}

export function touch(x: number, y: number, t = 0) {
  return {
    nativeEvent: { locationX: x, locationY: y, pageX: x, pageY: y, timestamp: t },
  } as GestureResponderEvent;
}

export function layout(width: number, height: number) {
  return { nativeEvent: { layout: { width, height, x: 0, y: 0 } } } as LayoutChangeEvent;
}

// Shallow controller tests only. Call render() explicitly after events or timers.
// Keep hook slots between calls, restore React before running effects or user code.
export function mount<T extends Element | null>(component: () => T) {
  const slots: { value?: any; deps?: Deps; cleanup?: ReturnType<Effect> }[] = [];
  let index = 0;
  const pending: (() => void)[] = [];
  function slot() {
    const i = index++;
    return (slots[i] ??= {});
  }
  function memo<T>(create: () => T, deps: Deps): T {
    const s = slot();
    if (!deps || s.deps?.length !== deps.length || deps.some((d, i) => !Object.is(d, s.deps![i]))) {
      s.deps = deps;
      s.value = create();
    }
    return s.value;
  }
  function effect(run: Effect, deps?: Deps) {
    const s = slot();
    memo(
      () =>
        pending.push(() => {
          s.cleanup?.();
          s.cleanup = run();
        }),
      deps,
    );
  }
  function reducer(reduce: (state: any, action: any) => any, initial: any, init?: (v: any) => any) {
    const s = slot();
    if (!('value' in s)) s.value = init ? init(initial) : initial;
    const dispatch = memo(
      () => (action: any) => {
        s.value = reduce(s.value, action);
      },
      [],
    );
    return [s.value, dispatch];
  }
  const hooks = {
    useRef: (current: unknown) => memo(() => ({ current }), []),
    useState: (initial: unknown) =>
      reducer(
        (v, update) => (typeof update === 'function' ? update(v) : update),
        initial,
        (v) => (typeof v === 'function' ? v() : v),
      ),
    useReducer: reducer,
    useMemo: memo,
    useCallback: (fn: unknown, deps: Deps) => memo(() => fn, deps),
    useEffect: effect,
    useLayoutEffect: effect,
    useImperativeHandle: (ref: React.RefObject<unknown>, create: () => unknown, deps: Deps) =>
      effect(() => {
        ref.current = create();
        return () => {
          ref.current = null;
        };
      }, deps),
  };
  return {
    render(): T {
      index = 0;
      const original = Object.fromEntries(Object.keys(hooks).map((k) => [k, React[k as keyof typeof hooks]]));
      let root: T;
      try {
        Object.assign(React, hooks);
        root = component();
      } finally {
        Object.assign(React, original);
      }
      pending.splice(0).forEach((run) => run());
      return root;
    },
    unmount() {
      slots.splice(0).forEach((s) => s.cleanup?.());
    },
  };
}
