import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { openSearch, people, session, toggleApplication } from './model';
import { CLOTH_THEME, type Props } from './types';

export const blue = CLOTH_THEME.primary;
export const paper = '#FBFBFC';
export const pale = '#EDF3FC';
export const line = '#ECECEF';
export const ink = '#18191C';
export const muted = '#8D8F94';
export const row = { flexDirection: 'row', alignItems: 'center' } as const;
export const center = { alignItems: 'center', justifyContent: 'center' } as const;
export const flex = { flex: 1 };
export function useTop() {
  return Math.max(0, 53 - useSafeAreaInsets().top);
}

const faces = ['🐳', '🦋', '🌌', '🐯', '🦔', '🍅', '🪐', '🦊', '🛸', '🦝', '⛺', '🐥', '🐧', '🐈'];
const colors = [
  '#224455',
  '#BDDCFA',
  '#33323D',
  '#E9BE8E',
  '#B7C29E',
  '#1D424C',
  '#504F7C',
  '#F5C593',
  '#148DAC',
  '#5E8590',
  '#668B9A',
  '#FFF7CC',
  '#BBEEEF',
  '#B5C1CA',
];

export function Avatar({
  index,
  size = 52,
  service,
}: {
  index: number;
  size?: number;
  service?: string;
}) {
  const backgroundColor = service
    ? service === 'shield'
      ? '#075CFF'
      : '#0085FF'
    : colors[index % colors.length];
  return (
    <View
      style={[
        center,
        { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor },
      ]}
    >
      {service ? (
        <Icon name={service} color="white" size={size * 0.67} />
      ) : (
        <>
          <View
            style={{
              position: 'absolute',
              width: size,
              height: size * 0.56,
              backgroundColor: '#ffffff42',
              top: -2,
              transform: [{ rotate: '-30deg' }],
            }}
          />
          <View
            style={{
              position: 'absolute',
              bottom: -size * 0.15,
              right: -4,
              width: size * 0.8,
              height: size * 0.6,
              borderRadius: size,
              backgroundColor: '#FFCE7550',
            }}
          />
          <Text style={{ fontSize: size * 0.68, includeFontPadding: false }}>
            {faces[index % faces.length]}
          </Text>
          {index !== 11 && (
            <Text
              style={{ position: 'absolute', left: 3, top: 2, color: 'white', fontSize: size * 0.24 }}
            >
              ✦
            </Text>
          )}
        </>
      )}
    </View>
  );
}

export function Back({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityLabel="返回" onPress={onPress} style={[center, { width: 42, height: 46 }]}>
      <Icon name="back" size={22} />
    </Pressable>
  );
}

export function SearchLink({ p, entry = false, tab = 0 }: { p: Props; entry?: boolean; tab?: number }) {
  return (
    <Pressable
      accessibilityLabel="搜索"
      onPress={() => openSearch(p, tab)}
      style={[
        row,
        center,
        {
          height: 37,
          marginHorizontal: 16,
          borderRadius: entry ? 11 : 22,
          gap: 6,
          backgroundColor: entry ? '#F0F0F3' : pale,
        },
      ]}
    >
      <Icon name="search" size={17} color={muted} />
      <Text style={{ fontSize: 16, color: muted }}>
        {entry ? (tab === 2 ? '群号/群名称' : 'QQ号/QID/手机号/群') : '搜索'}
      </Text>
    </Pressable>
  );
}

export function HomeHeader({
  p,
  contacts = false,
  title,
}: {
  p: Props;
  contacts?: boolean;
  title?: string;
}) {
  const top = useTop();
  return (
    <View style={{ paddingTop: top, paddingBottom: contacts ? 7 : 40 }}>
      <View style={[row, { paddingHorizontal: 14, height: 56, gap: 10 }]}>
        <Avatar index={11} size={36} />
        <View style={flex}>
          <Text style={{ fontSize: 17, color: ink, fontWeight: '600' }}>
            {contacts ? '联系人' : title || p.data.profile.nickname}
          </Text>
          {!contacts && !title && (
            <View style={[row, { gap: 4, marginTop: 2 }]}>
              <View style={{ width: 8, height: 8, borderRadius: 5, backgroundColor: '#20D77B' }} />
              <Text style={{ fontSize: 10, color: ink }}>在线 · WiFi › 🏠 去沏茶</Text>
            </View>
          )}
        </View>
        <Pressable
          hitSlop={10}
          accessibilityLabel={contacts ? '加好友' : '更多操作'}
          onPress={() => (contacts ? p.navigate('add_friend') : p.show('popover'))}
        >
          <Icon name={contacts ? 'add' : 'plus'} size={22} />
        </Pressable>
      </View>
    </View>
  );
}

const tabs = ['消息', '频道', '联系人', '动态'];
export function HomeTabs({ p, active }: { p: Props; active: number }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      style={[
        row,
        {
          height: Math.max(57, 94 - bottom),
          alignItems: 'flex-start',
          paddingTop: 8,
          borderTopColor: '#E1E2E8',
          borderTopWidth: StyleSheet.hairlineWidth,
          backgroundColor: '#F5F5FB',
        },
      ]}
    >
      {tabs.map((text, i) => {
        const color = active === i ? blue : ink;
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: i === active }}
            key={text}
            style={[flex, center, { gap: 4 }]}
            onPress={() => {
              p.update({ homeTab: i });
              p.navigate(i === 2 ? 'contacts' : 'messages');
            }}
          >
            <Icon
              name={['chat', 'channel', 'person', 'live'][i]}
              size={23}
              color={color}
              active={i === active}
            />
            <Text style={{ fontSize: 10, color, fontWeight: active === i ? '600' : '400' }}>{text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Apply({ p, id, label = '添加' }: { p: Props; id: string; label?: string }) {
  const done = session(p.shared).applications.includes(id);
  return (
    <Pressable
      hitSlop={5}
      onPress={() => p.update((prev) => toggleApplication(session(prev), id))}
      style={[
        center,
        {
          minWidth: label.length > 2 ? 76 : 60,
          paddingHorizontal: 10,
          height: 32,
          borderRadius: 18,
          borderWidth: 0.8,
          borderColor: done ? '#ADDDFB' : '#CACAD0',
          backgroundColor: done ? pale : paper,
        },
      ]}
    >
      <Text style={{ fontSize: 14, color: done ? blue : ink }}>{done ? '已申请' : label}</Text>
    </Pressable>
  );
}

export function Person({ p, index, compact = false }: { p: Props; index: number; compact?: boolean }) {
  const [name, age, sign, area, ...tags] = people[index];
  return (
    <View
      style={[
        row,
        {
          alignItems: 'flex-start',
          gap: 13,
          paddingHorizontal: 16,
          paddingVertical: compact ? 14 : 13,
          minHeight: 100,
        },
      ]}
    >
      <Avatar index={index} />
      <View style={flex}>
        <View style={[row, { height: 28 }]}>
          <Text numberOfLines={1} style={[flex, { color: ink, fontSize: 17, fontWeight: '500' }]}>
            {name}
          </Text>
          <Apply p={p} id={'u' + index} label={compact ? '加好友' : '添加'} />
        </View>
        <Text style={{ fontSize: 12, color: '#444449', marginBottom: 8 }}>
          <Text style={{ color: index % 3 === 0 ? '#138EFF' : '#F792B3' }}>
            {index % 3 === 0 ? '♂' : '♀'}{' '}
          </Text>
          {age} │ {sign} │ {area}
        </Text>
        {index === 2 && (
          <Text numberOfLines={1} style={{ color: '#555', fontSize: 13, marginBottom: 5 }}>
            喜欢晴天，也喜欢黄昏的风和雨。
          </Text>
        )}
        {index === 3 && (
          <View style={[row, { gap: 2, marginBottom: 7 }]}>
            {['🎨', '⛺', '🦋', '🌇', '🎐'].map((item, i) => (
              <View key={item} style={[flex, center, { height: 54, backgroundColor: colors[i + 4] }]}>
                <Text style={{ fontSize: 30 }}>{item}</Text>
              </View>
            ))}
          </View>
        )}
        <View style={[row, { gap: 5, flexWrap: 'wrap' }]}>
          {tags.map((v, i) => (
            <Text
              key={v}
              style={{
                color: i === 0 && index % 2 === 0 ? '#8054B4' : '#444448',
                backgroundColor: i === 0 && index % 2 === 0 ? '#F2EDFA' : '#EEEEF0',
                fontSize: 11,
                paddingHorizontal: 6,
                paddingVertical: 4,
                borderRadius: 5,
              }}
            >
              {v}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

export function Suggestions({ p, compact = false }: { p: Props; compact?: boolean }) {
  return (
    <View style={{ backgroundColor: paper }}>
      <Pressable
        onPress={() => (compact ? p.navigate('add_friend') : openSearch(p))}
        style={[row, { height: 43, marginHorizontal: 16, gap: 6 }]}
      >
        <Text style={[flex, { fontSize: 15, color: ink }]}>
          {compact ? '可能感兴趣' : '可能感兴趣的人'}
        </Text>
        {compact ? (
          <Text
            style={{
              backgroundColor: '#DBF6F0',
              fontSize: 11,
              color: '#225650',
              paddingVertical: 4,
              paddingHorizontal: 9,
              borderRadius: 13,
            }}
          >
            🎙 112人正在话题房热聊
          </Text>
        ) : (
          <Text style={{ color: muted, fontSize: 14 }}>查看更多</Text>
        )}
        <Icon name="next" color={muted} size={15} />
      </Pressable>
      {people.slice(0, compact ? 2 : 7).map(([name], index) => (
        <Person key={name} index={index} p={p} compact={compact} />
      ))}
    </View>
  );
}
