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
