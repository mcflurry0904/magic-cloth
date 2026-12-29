import React, {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { sparks } from '../engine/motion';

export type BurstHandle = { fire: (x: number, y: number, power?: number) => void };
type Props = { seed: number; colors: readonly string[] };
type Hit = { serial: number; x: number; y: number; power: number };

const Burst = memo(function Burst({
  seed,
  colors,
  hit,
  retire,
}: Props & { hit: Hit; retire: (serial: number) => void }) {
  const { x, y, serial, power } = hit;
  const [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(time, {
      toValue: 1,
      duration: 360 + 110 * power,
      easing: Easing.linear,
      useNativeDriver: true,
      isInteraction: false,
    });
    let active = true;
    animation.start(({ finished }) => {
      if (active && finished) retire(serial);
    });
    return () => {
      active = false;
      animation.stop();
    };
  }, [power, serial, time, retire]);

  const color = (i: number) => colors[(serial + i) % colors.length] ?? '#FFFFFF';
  // One native timeline drives the flash, the receding wavefront and all debris.
  const expand = (distance: number) =>
    time.interpolate({
      inputRange: [0, 0.18, 0.44, 0.72, 1],
      outputRange: [0.1, 0.46, 0.79, 0.95, 1].map((k) => k * distance * power),
    });
  const shrink = time.interpolate({
    inputRange: [0, 0.13, 0.46, 1],
    outputRange: [0.25, 1.25, 1, 0],
  });
  return (
    <>
      <Animated.View
        style={{
          position: 'absolute',
          left: x - 25,
          top: y - 25,
          width: 50,
          height: 50,
          borderRadius: 25,
          backgroundColor: '#FFFFFF',
          opacity: time.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.85, 0, 0] }),
          transform: [{ scale: expand(1.55) }],
        }}
      />
      <Animated.View
        style={{
          position: 'absolute',
          left: x - 36,
          top: y - 36,
          width: 72,
          height: 72,
          borderRadius: 36,
          borderWidth: 2.5,
          borderColor: color(0),
          opacity: time.interpolate({ inputRange: [0, 0.16, 0.8, 1], outputRange: [1, 0.95, 0, 0] }),
          transform: [{ scale: expand(1.7) }],
        }}
      />
      {sparks(seed, serial, power > 1.2 ? 13 : 9).map(({ dx, dy, size, spin }, i) => {
        const ray = i % 2 === 0;
        const width = ray ? size * 2.5 : size;
        const height = ray ? size * 0.55 : size;
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: x - width / 2,
              top: y - height / 2,
              width,
              height,
              borderRadius: ray || i % 4 === 1 ? size : 1.5,
              backgroundColor: color(i + 1),
              transform: [
                { translateX: expand(dx) },
                { translateY: expand(dy) },
                {
                  rotate: time.interpolate({
                    inputRange: [0, 1],
                    outputRange: [angle + 'deg', angle + spin * (ray ? 0.12 : 1) + 'deg'],
                  }),
                },
                { scale: shrink },
              ],
            }}
          />
        );
      })}
    </>
  );
});

export const BurstLayer = forwardRef<BurstHandle, Props>(function BurstLayer(props, ref) {
  const next = useRef(0);
  const layer = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);
  function measureOrigin() {
    layer.current?.measure((_x, _y, _width, _height, pageX, pageY) => {
      origin.current = { x: pageX, y: pageY };
    });
  }
  const [pool, setPool] = useState<Hit[]>([]);
  const retire = useCallback((serial: number) => {
    setPool((current) => current.filter((hit) => hit.serial !== serial));
  }, []);
  useImperativeHandle(
    ref,
    () => ({
      fire(x, y, power = 1) {
        const offset = origin.current;
        if (!offset || !Number.isFinite(x) || !Number.isFinite(y)) return;
        const hit = {
          serial: next.current++,
          x: x - offset.x,
          y: y - offset.y,
          power: Number.isFinite(power) ? Math.max(0.5, Math.min(2, power)) : 1,
        };
        setPool((current) => [...current.slice(-2), hit]);
      },
    }),
    [],
  );
  return (
    <View
      ref={layer}
      collapsable={false}
      onLayout={measureOrigin}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
    >
      {pool.map((hit) => (
        <Burst key={hit.serial} {...props} hit={hit} retire={retire} />
      ))}
    </View>
  );
});
