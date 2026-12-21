import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '../Icon';
import { groups, people, session } from '../model';
import type { ContactsViewProps } from '../types';
import {
  Avatar,
  blue,
  center,
  flex,
  HomeHeader,
  HomeTabs,
  ink,
  line,
  muted,
  paper,
  row,
  SearchLink,
  Suggestions,
} from '../ui';

const labels = ['分组', '好友', '群聊', '频道', '设备'];
const sections = [
  ['特别关心', '2/2'],
  ['画室同桌', '4/7'],
  ['周末伙伴', '3/5'],
  ['我的好友', '11/19'],
  ['家人', '2/6'],
];
export function ContactsView(p: ContactsViewProps) {
  const [selected, setSelected] = useState(0);
  const [opened, setOpened] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const count = session(p.shared).applications.length;
  const entries = [
    [],
    people.map((v) => v[0]),
    groups,
    ['蓝晒与纸艺', '山林写生社'],
    ['我的电脑', '平板电脑'],
  ][selected];
  return (
    <View style={flex}>
      <HomeHeader p={p} contacts />
      <ScrollView
        style={{ backgroundColor: line, borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ backgroundColor: paper, paddingVertical: 12 }}>
          <SearchLink p={p} />
        </View>
        <Suggestions compact p={p} />
        <View style={{ marginVertical: 8, backgroundColor: paper }}>
          {['新朋友', '群通知'].map((v) => (
            <View key={v}>
              <Pressable
                onPress={() => setNotice(notice === v ? '' : v)}
                style={[
                  row,
                  { height: 55, paddingHorizontal: 16, borderBottomWidth: 0.5, borderColor: line },
                ]}
              >
                <Text style={[flex, { color: ink, fontSize: 16 }]}>{v}</Text>
                <Icon name="next" color={muted} size={15} />
              </Pressable>
              {notice === v && (
                <Text onPress={() => p.navigate('add_friend')} style={{ padding: 16, color: muted }}>
                  {count ? '已提交 ' + count + ' 条申请' : '暂无新通知'}　去找朋友 ›
                </Text>
              )}
            </View>
          ))}
        </View>
        <View style={{ backgroundColor: paper, minHeight: 310 }}>
          <View style={[row, { paddingHorizontal: 15, borderBottomWidth: 0.5, borderColor: line }]}>
            {labels.map((v, i) => (
              <Pressable onPress={() => setSelected(i)} key={v} style={[flex, center, { height: 49 }]}>
                <Text style={{ fontSize: 16, color: ink, fontWeight: selected === i ? '600' : '400' }}>
                  {v}
                </Text>
                {selected === i && (
                  <View
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      borderRadius: 3,
                      height: 3,
                      width: 32,
                      backgroundColor: blue,
                    }}
                  />
                )}
              </Pressable>
            ))}
          </View>
          {selected === 0
            ? sections.map(([name, total], i) => (
                <View key={name}>
                  <Pressable
                    accessibilityState={{ expanded: opened.includes(name) }}
                    onPress={() =>
                      setOpened((list) =>
                        list.includes(name) ? list.filter((v) => v !== name) : [...list, name],
                      )
                    }
                    style={[row, { paddingHorizontal: 16, height: 53, gap: 10 }]}
                  >
                    <Text style={{ color: muted, fontSize: 12 }}>
                      {opened.includes(name) ? '▼' : '▶'}
                    </Text>
                    <Text style={[flex, { fontSize: 16, color: ink }]}>{name}</Text>
                    <Text style={{ color: muted, fontSize: 11 }}>{total}</Text>
                  </Pressable>
                  {opened.includes(name) &&
                    people.slice(i, i + 2).map(([v], j) => <Contact key={v} name={v} index={j + i} />)}
                </View>
              ))
            : entries.map((v, i) => (
                <Pressable
                  key={v}
                  onPress={() => (selected === 2 ? p.navigate('chat') : p.navigate('add_friend'))}
                >
                  <Contact name={v} index={i} />
                </Pressable>
              ))}
        </View>
      </ScrollView>
      <HomeTabs p={p} active={2} />
    </View>
  );
}

function Contact({ name, index }: { name: string; index: number }) {
  return (
    <View style={[row, { paddingVertical: 8, paddingHorizontal: 25, gap: 12 }]}>
      <Avatar index={index} size={37} />
      <Text style={{ fontSize: 16, color: ink }}>{name}</Text>
    </View>
  );
}
