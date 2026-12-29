import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** Local touch coordinates and rendered geometry share the same measured bounds. */
export function useSurface() {
  const [bounds, setBounds] = useState({ width: 1, height: 1, ready: false });
  const onLayout = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    const width = Math.max(1, layout.width);
    const height = Math.max(1, layout.height);
    const ready = layout.width > 0 && layout.height > 0;
    setBounds((old) =>
      old.width === width && old.height === height && old.ready === ready ? old : { width, height, ready },
    );
  }, []);
  return { ...bounds, onLayout };
}
