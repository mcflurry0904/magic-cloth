import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { center, heavy, mono, row } from '../theme';
import { legend, toys, type Toy, type ToyProps } from '../types';
import { Mark } from './Mark';

export function Hub({ theme: t, height, width, open }: ToyProps & { open: (to: Toy) => void }) {
  const paints = [t.blue, t.mint, t.yellow, t.pink, t.orange, t.violet];
  const size = Math.min(height * 0.117, width * 0.23);
  return (
    <View style={{ flex: 1, gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        onPress={() => open('bloom')}
        style={({ pressed }) => [
          row,
          {
            flex: 1.11,
            backgroundColor: t.dark,
            borderRadius: 28,
            paddingLeft: 22,
            overflow: 'hidden',
            transform: [{ scale: pressed ? 0.97 : 1 }],
          },
        ]}
      >
        <View style={{ gap: 5 }}>
          <Text style={[heavy, { color: t.yellow, fontSize: Math.min(35, height * 0.055) }]}>花火镜</Text>
          <Text style={{ color: t.paper, fontSize: 14 }}>指尖画弧，万花盛开</Text>
          {height > 500 && (
            <View
              style={[
                row,
                center,
                { marginTop: 8, backgroundColor: t.paper, height: 32, width: 100, borderRadius: 20 },
              ]}
            >
              <Text style={[heavy, { color: t.ink, fontSize: 14 }]}>转一转　↗</Text>
            </View>
          )}
        </View>
        <View style={{ position: 'absolute', right: -10, transform: [{ rotate: '10deg' }] }}>
          <Mark route="bloom" theme={t} size={Math.min(width * 0.54, height * 0.33)} />
        </View>
      </Pressable>
      {[0, 2, 4].map((base) => (
        <View key={base} style={{ flexDirection: 'row', flex: 1, gap: 10 }}>
          {[base, base + 1].map((i) => {
            const id = toys[i];
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                onPress={() => open(id)}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    padding: 14,
                    borderRadius: 24,
                    justifyContent: 'space-between',
                    backgroundColor: paints[i],
                    borderColor: '#0000001C',
                    borderBottomWidth: pressed ? 0 : 5,
                    transform: [{ translateY: pressed ? 4 : 0 }],
                  },
                ]}
              >
                <Text style={[mono, { color: t.ink, fontSize: 14 }]}>0{i + 1}</Text>
                <View
                  style={{
                    position: 'absolute',
                    right: 16,
                    top: 10,
                    transform: [{ rotate: i % 2 ? '9deg' : '-9deg' }],
                  }}
                >
                  <Mark theme={t} size={size} route={id} />
                </View>
                <View>
                  <Text style={[heavy, { color: t.ink, fontSize: height < 520 ? 17 : 21 }]}>
                    {legend[id][0]}
                  </Text>
                  {height > 545 && (
                    <Text style={[mono, { color: t.ink, fontSize: 12, marginTop: 1 }]}>{legend[id][2]}</Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
