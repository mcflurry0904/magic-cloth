import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../Icon';
import { latest, menuItems, session } from '../model';
import type { MessagesViewProps } from '../types';
import {
  Avatar,
  center,
  flex,
  HomeHeader,
  HomeTabs,
  ink,
  muted,
  paper,
  row,
  SearchLink,
  useTop,
} from '../ui';

export function MessagesView(p: MessagesViewProps) {
  const state = session(p.shared);
  const tab = state.homeTab === 2 ? 0 : state.homeTab;
  const [note, setNote] = useState('');
  const top = useTop();
  const title = tab === 1 ? '频道' : tab === 3 ? '动态' : '';
  const items = [latest(state), ...p.data.messages.slice(1)];
  return (
    <View style={flex}>
      <HomeHeader p={p} title={title} />
      <View
        style={[
          flex,
          { paddingTop: 12, backgroundColor: paper, borderTopLeftRadius: 12, borderTopRightRadius: 12 },
        ]}
      >
        <SearchLink p={p} />
        <ScrollView contentContainerStyle={{ paddingTop: 12 }} showsVerticalScrollIndicator={false}>
          {tab === 0
            ? items.map((m, i) => (
                <Pressable
                  key={m.id}
                  onPress={() => (i === 0 ? p.navigate('chat') : setNote(m.sender + ' · ' + m.preview))}
                  style={({ pressed }) => [
                    row,
                    {
                      backgroundColor: pressed ? '#E9EBF0' : paper,
                      paddingHorizontal: 16,
                      height: 72,
                      gap: 14,
                    },
                  ]}
                >
                  <Avatar
                    index={i === 0 ? 10 : 3}
                    service={['', 'notice', 'shield', 'game', 'pc', ''][i]}
                    size={53}
                  />
                  <View style={[flex, { gap: 4 }]}>
                    <View style={row}>
                      <Text
                        style={[flex, { fontSize: 17, color: ink, fontWeight: '500' }]}
                        numberOfLines={1}
                      >
                        {m.sender}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#B5B5BA' }}>{m.time_label}</Text>
                    </View>
                    <View style={row}>
                      <Text numberOfLines={1} style={[flex, { color: muted, fontSize: 14 }]}>
                        {m.preview}
                      </Text>
                      {i === 0 && <Text style={{ color: '#AAA', fontSize: 13 }}>♧</Text>}
                    </View>
                  </View>
                </Pressable>
              ))
            : (tab === 1 ? ['蓝晒与纸艺', '山林写生社', '每周好书'] : ['好友动态', '相册', '收藏']).map(
                (v, i) => (
                  <Pressable onPress={() => setNote(v)} key={v} style={[row, { padding: 16, gap: 14 }]}>
                    <Avatar index={i} />
                    <Text style={{ fontSize: 17 }}>{v}</Text>
                  </Pressable>
                ),
              )}
        </ScrollView>
      </View>
      <HomeTabs p={p} active={tab} />
      {p.overlay === 'popover' && (
        <View style={StyleSheet.absoluteFill}>
          <Pressable
            accessibilityLabel="关闭菜单"
            onPress={() => p.show(null)}
            style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(18,21,24,0.58)' }]}
          />
          <View
            style={{
              position: 'absolute',
              top: top + 60,
              right: 12,
              width: 170,
              backgroundColor: 'white',
              borderRadius: 14,
              paddingVertical: 8,
            }}
          >
            <View
              style={{
                width: 14,
                height: 14,
                position: 'absolute',
                top: -5,
                right: 10,
                transform: [{ rotate: '45deg' }],
                backgroundColor: 'white',
              }}
            />
            {menuItems.map((v, i) => (
              <Pressable
                key={v}
                onPress={() => {
                  if (i === 2) p.navigate('add_friend');
                  else {
                    p.show(null);
                    setNote(v);
                  }
                }}
                style={({ pressed }) => [
                  row,
                  {
                    height: 54,
                    paddingHorizontal: 20,
                    gap: 16,
                    backgroundColor: pressed ? '#F4F5F7' : 'transparent',
                  },
                ]}
              >
                <Icon name={['more', 'channel', 'add', 'scan', 'transfer', 'pay'][i]} size={21} />
                <Text style={{ fontSize: 16, color: ink }}>{v}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      {note !== '' && (
        <Pressable onPress={() => setNote('')} style={[StyleSheet.absoluteFill, center]}>
          <Text
            style={{
              backgroundColor: '#202126DD',
              color: 'white',
              padding: 15,
              margin: 35,
              borderRadius: 10,
            }}
          >
            {note}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
