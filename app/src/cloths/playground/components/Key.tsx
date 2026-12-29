import React from 'react';
import { Pressable, Text, type ViewStyle } from 'react-native';
import { center, heavy, type Theme } from '../theme';

export function Key({
  theme: t,
  label,
  onPress,
  active,
  disabled,
  color,
  style,
}: {
  theme: Theme;
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  color?: string;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        center,
        {
          flex: 1,
          height: 48,
          borderRadius: 16,
          backgroundColor: active ? t.ink : (color ?? t.paper),
          borderBottomWidth: pressed ? 0 : 3,
          borderColor: active ? t.dark : '#0000001A',
          opacity: disabled ? 0.4 : 1,
          transform: [{ translateY: pressed ? 2 : 0 }],
        },
        style,
      ]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          heavy,
          {
            color: active ? t.paper : t.ink,
            fontSize: 15,
            paddingHorizontal: 4,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
