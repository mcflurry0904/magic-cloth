import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '../Icon';
import { openSearch } from '../model';
import type { AddFriendViewProps } from '../types';
import { Back, center, flex, ink, paper, row, SearchLink, Suggestions, useTop } from '../ui';

const actions = ['手机联系人', '扫一扫', '面对面添加', '条件查找', '面对面建群', '附近的人', '结伴交友'];

export function AddFriendView(p: AddFriendViewProps) {
  const [group, setGroup] = useState(false);
  const top = useTop();
  return (
    <View style={[flex, { paddingTop: top, backgroundColor: paper }]}>
      <View style={[row, { height: 52, marginBottom: 22 }]}>
        <Back onPress={p.back} />
        <View
          style={[
            row,
            { backgroundColor: '#EDEDF0', borderRadius: 24, padding: 3, marginHorizontal: 'auto' },
          ]}
        >
          {['找人', '找群'].map((v, i) => (
            <Pressable
              key={v}
              accessibilityState={{ selected: group === !!i }}
              onPress={() => setGroup(!!i)}
              style={[
                center,
                {
                  height: 31,
                  width: 77,
                  borderRadius: 19,
                  backgroundColor: group === !!i ? 'white' : 'transparent',
                },
              ]}
            >
              <Text style={{ fontSize: 16, color: ink, fontWeight: group === !!i ? '600' : '400' }}>
                {v}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ width: 42 }} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <SearchLink p={p} entry tab={group ? 2 : 0} />
        <View style={[row, { flexWrap: 'wrap', paddingTop: 24, paddingBottom: 18 }]}>
          {actions.map((v, i) => (
            <Pressable
              key={v}
              onPress={() => openSearch(p, group || i === 4 ? 2 : 1)}
              style={[center, { width: '25%', height: 82, gap: 14 }]}
            >
              <Icon
                name={['phone', 'scan', 'signal', 'search', 'chat', 'location', 'add'][i]}
                size={21}
              />
              <Text style={{ color: ink, fontSize: 14 }}>{v}</Text>
            </Pressable>
          ))}
        </View>
        {group ? (
          <Pressable style={[center, { padding: 30 }]} onPress={() => openSearch(p, 2)}>
            <Text style={{ fontSize: 16 }}>搜索感兴趣的群聊 ›</Text>
          </Pressable>
        ) : (
          <Suggestions p={p} />
        )}
      </ScrollView>
    </View>
  );
}
