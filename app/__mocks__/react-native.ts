import React from 'react';

const makeHost = (name: string) =>
  function MockRNComponent(props: Record<string, unknown>) {
    return React.createElement(name, props, props.children as React.ReactNode);
  };

export const View = makeHost('View');
export const Text = makeHost('Text');
export const ScrollView = makeHost('ScrollView');
export const FlatList = ({
  data = [],
  renderItem,
  ListHeaderComponent,
  ListEmptyComponent,
}: {
  data?: unknown[];
  renderItem?: (info: { item: unknown; index: number }) => React.ReactNode;
  ListHeaderComponent?: React.ReactNode | (() => React.ReactNode);
  ListEmptyComponent?: React.ReactNode | (() => React.ReactNode);
}) => {
  const header =
    typeof ListHeaderComponent === 'function' ? ListHeaderComponent() : ListHeaderComponent;
  const empty =
    typeof ListEmptyComponent === 'function' ? ListEmptyComponent() : ListEmptyComponent;
  const items =
    data.length > 0 && renderItem
      ? data.map((item, index) => renderItem({ item, index }))
      : empty;
  return React.createElement('FlatList', null, header, items);
};
export const TouchableOpacity = makeHost('TouchableOpacity');
export const Pressable = makeHost('Pressable');
export const Modal = ({
  visible = true,
  children,
}: {
  visible?: boolean;
  children?: React.ReactNode;
}) => (visible ? React.createElement('Modal', null, children) : null);
export const SafeAreaView = makeHost('SafeAreaView');
export const TextInput = makeHost('TextInput');
export const ActivityIndicator = makeHost('ActivityIndicator');
export const RefreshControl = makeHost('RefreshControl');
export const KeyboardAvoidingView = makeHost('KeyboardAvoidingView');
export const StatusBar = Object.assign(makeHost('RNStatusBar'), {
  currentHeight: 28,
});

export const StyleSheet = {
  create: <T extends Record<string, unknown>>(styles: T): T => styles,
  hairlineWidth: 1,
  absoluteFillObject: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
};

export const Platform = {
  OS: 'android',
  select: <T>(map: { android?: T; default?: T }): T | undefined => map.android ?? map.default,
};

export const BackHandler = { addEventListener: () => ({ remove() {} }) };

const linear = (n: number) => n;
export const Easing = { linear, cubic: linear, quad: linear, in: () => linear, out: () => linear };

type Done = (result: { finished: boolean }) => void;
type Point = { x: number; y: number };

// Controllable endpoints for interruption and cleanup tests. No simulated frames.
class Scalar {
  animation?: { stop(): void };
  constructor(private value: number) {}
  __getValue() {
    return this.value;
  }
  setValue(n: number) {
    this.animation?.stop();
    this.value = n;
  }
  stopAnimation(callback?: (n: number) => void) {
    this.animation?.stop();
    callback?.(this.value);
  }
  interpolate(config: object) {
    return { parent: this, ...config };
  }
}

class Pair {
  x: Scalar;
  y: Scalar;
  animation?: { stop(): void };
  constructor({ x, y }: Point = { x: 0, y: 0 }) {
    this.x = new Scalar(x);
    this.y = new Scalar(y);
  }
  __getValue() {
    return { x: this.x.__getValue(), y: this.y.__getValue() };
  }
  setValue({ x, y }: Point) {
    this.animation?.stop();
    this.x.setValue(x);
    this.y.setValue(y);
  }
  stopAnimation(callback?: (p: Point) => void) {
    this.animation?.stop();
    callback?.(this.__getValue());
  }
  getTranslateTransform() {
    return [{ translateX: this.x }, { translateY: this.y }];
  }
}

function animate(value: Scalar | Pair, options: { toValue: number | Point; duration?: number }) {
  let timer: ReturnType<typeof setTimeout>;
  let done: Done | undefined;
  function finish(finished: boolean) {
    if (value.animation !== animation) return;
    clearTimeout(timer);
    value.animation = undefined;
    if (finished) {
      if (value instanceof Scalar) value.setValue(options.toValue as number);
      else value.setValue(options.toValue as Point);
    }
    done?.({ finished });
  }
  const animation = {
    start(callback?: Done) {
      value.stopAnimation();
      value.animation = animation;
      done = callback;
      timer = setTimeout(() => finish(true), options.duration ?? 300);
    },
    stop() {
      finish(false);
    },
  };
  return animation;
}

export const Animated = {
  View,
  Text,
  Value: Scalar,
  ValueXY: Pair,
  timing: animate,
  spring: animate,
  parallel(children: ReturnType<typeof animate>[]) {
    return {
      start(done?: Done) {
        let remaining = children.length;
        let success = true;
        children.forEach((child) =>
          child.start(({ finished }) => {
            success &&= finished;
            if (--remaining === 0) done?.({ finished: success });
          }),
        );
      },
      stop() {
        children.forEach((child) => child.stop());
      },
    };
  },
};
