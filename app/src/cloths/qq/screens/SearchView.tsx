import React, { useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Icon } from '../Icon';
import { groups, people, searchTabs, session } from '../model';
import type { SearchViewProps } from '../types';
import {
  Apply,
  Avatar,
  Back,
  blue,
  center,
  flex,
  ink,
  line,
  muted,
  pale,
  paper,
  row,
  Suggestions,
  useTop,
} from '../ui';

const options = [
  ['智能排序', '人数优先', '活跃优先'],
  ['人数不限', '100人以内', '100人以上'],
  ['全国', '本地', '周边'],
];
export function SearchView(p: SearchViewProps) {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { query, submitted, searchTab } = session(p.shared);
  const [filter, setFilter] = useState([0, 0, 0]);
  const [loading, setLoading] = useState(-1);
  const active = p.overlay === 'loading' ? loading : searchTab;
  const top = useTop();
  const submit = (index: number) => {
    Keyboard.dismiss();
    setLoading(index);
    p.load({ submitted: true, searchTab: index });
  };
  const edit = () => {
    p.show(null);
    p.update({ submitted: false });
  };
  const goBack = () => {
    Keyboard.dismiss();
    p.back();
  };
  const clear = () => {
    edit();
    p.update({ query: '' });
    input.current?.focus();
  };
  return (
    <View style={[flex, { paddingTop: top, backgroundColor: paper }]}>
      <View style={[row, { height: 64 }]}>
        <Back onPress={goBack} />
        <View
          style={[
            row,
            flex,
            { height: 37, paddingHorizontal: 13, gap: 6, backgroundColor: pale, borderRadius: 22 },
          ]}
        >
          <Icon name="search" color={muted} size={17} />
          <TextInput
            ref={input}
            accessibilityLabel="搜索输入框"
            autoFocus={!submitted}
            value={query}
            autoCorrect={false}
            returnKeyType="search"
            placeholder="QQ号/QID/手机号/群"
            placeholderTextColor={muted}
            onFocus={edit}
            onChangeText={(text) => p.update({ query: text, submitted: false })}
            onSubmitEditing={() => query.trim() && submit(searchTab)}
            style={[flex, { padding: 0, height: 37, color: ink, fontSize: 16 }]}
          />
          {!!query && (
            <Pressable
              onPress={clear}
              hitSlop={9}
              accessibilityLabel="清除"
              style={[center, { width: 16, height: 16, borderRadius: 9, backgroundColor: muted }]}
            >
              <Text style={{ fontSize: 13, lineHeight: 15, color: 'white' }}>×</Text>
            </Pressable>
          )}
        </View>
        <Pressable style={[center, { width: 65, height: 44 }]} onPress={goBack}>
          <Text style={{ color: '#264C89', fontSize: 16 }}>取消</Text>
        </Pressable>
      </View>
      {!submitted && p.overlay !== 'loading' ? (
        <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: line }}>
          {query.length > 0 ? (
            <Pressable
              onPress={() => submit(searchTab)}
              style={[row, { paddingHorizontal: 16, height: 48, backgroundColor: paper }]}
            >
              <Text numberOfLines={1} style={[flex, { color: ink, fontSize: 15 }]}>
                网络查找<Text style={{ color: blue }}>"{query}"</Text>相关的人、群和频道
              </Text>
              <Icon name="next" size={16} color={muted} />
            </Pressable>
          ) : (
            <Suggestions p={p} />
          )}
        </ScrollView>
      ) : (
        <>
          <View style={{ height: 53 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 9 }}
            >
              {searchTabs.map((v, i) => (
                <Pressable
                  key={v}
                  accessibilityRole="tab"
                  onPress={() => submit(i)}
                  style={[center, { paddingHorizontal: 11 }]}
                >
                  <Text style={{ color: ink, fontSize: 16, fontWeight: active === i ? '600' : '400' }}>
                    {v}
                  </Text>
                  {active === i && (
                    <View
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        width: 33,
                        height: 3,
                        backgroundColor: blue,
                        borderRadius: 3,
                      }}
                    />
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <ScrollView
            key={active}
            style={{ backgroundColor: line }}
            contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 8, gap: 8 }}
          >
            {p.overlay !== 'loading' && (
              <>
                {active === 2 && (
                  <View
                    style={[
                      row,
                      { paddingVertical: 9, paddingHorizontal: 8, gap: 8, backgroundColor: paper },
                    ]}
                  >
                    {options.map((choices, i) => (
                      <Pressable
                        key={choices[0]}
                        onPress={() => {
                          setFilter((values) =>
                            values.map((n, j) => (i === j ? (n + 1) % choices.length : n)),
                          );
                          submit(2);
                        }}
                        style={[
                          flex,
                          row,
                          {
                            borderRadius: 6,
                            backgroundColor: '#F1F1F3',
                            paddingHorizontal: 11,
                            height: 36,
                          },
                        ]}
                      >
                        <Text style={[flex, { fontSize: 13, color: filter[i] ? blue : muted }]}>
                          {choices[filter[i]]}
                        </Text>
                        <Text style={{ color: muted }}>⌄</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                {(active === 0 ? [1, 2, 3] : [active]).map((kind) => {
                  const ids = Array.from(
                    { length: active === 0 ? 3 : kind === 1 ? people.length : groups.length },
                    (_, i) => i,
                  );
                  if (active === 2 && filter[0]) ids.reverse();
                  return (
                    <View
                      key={kind}
                      style={{
                        borderRadius: 8,
                        overflow: 'hidden',
                        backgroundColor: active === 2 ? line : paper,
                        gap: active === 2 ? 8 : 0,
                      }}
                    >
                      {active === 0 && (
                        <Pressable
                          style={[row, { paddingHorizontal: 16, height: 55 }]}
                          onPress={() => submit(kind)}
                        >
                          <Text numberOfLines={1} style={[flex, { color: ink, fontSize: 15 }]}>
                            <Text style={{ color: blue }}>{query}</Text> – {searchTabs[kind]}
                          </Text>
                          <Text style={{ color: muted, fontSize: 14 }}>更多 </Text>
                          <Icon name="next" color={muted} size={14} />
                        </Pressable>
                      )}
                      {ids
                        .filter(
                          (i) =>
                            active !== 2 ||
                            ((!filter[1] || (i % 2) + 1 === filter[1]) &&
                              (!filter[2] || (Math.floor(i / 2) % 2) + 1 === filter[2])),
                        )
                        .map((i) => (
                          <View
                            key={i}
                            style={[
                              row,
                              {
                                height: 75,
                                paddingHorizontal: 9,
                                gap: 13,
                                borderRadius: active === 2 ? 8 : 0,
                                backgroundColor: paper,
                              },
                            ]}
                          >
                            {kind === 3 ? (
                              <View
                                style={[
                                  center,
                                  { width: 52, height: 52, backgroundColor: '#121316', borderRadius: 6 },
                                ]}
                              >
                                <Icon name="channel" color="#575D66" size={22} />
                              </View>
                            ) : (
                              <Avatar index={kind === 1 ? i : kind === 2 && i < 3 ? 12 : i + 4} />
                            )}
                            <View style={[flex, { gap: 5 }]}>
                              <Text numberOfLines={1} style={{ color: ink, fontSize: 16 }}>
                                <Text style={{ color: blue }}>{query}</Text>
                                {kind === 1
                                  ? ' (虚构-0' + (101 + i) + ')'
                                  : kind === 2
                                    ? ' · ' + groups[i]
                                    : ' · ' + searchTabs[kind] + (i + 1)}
                              </Text>
                              <Text
                                style={{
                                  alignSelf: 'flex-start',
                                  fontSize: 11,
                                  color: muted,
                                  backgroundColor: '#F2F2F4',
                                  borderRadius: 4,
                                  paddingHorizontal: 4,
                                }}
                              >
                                {kind === 1
                                  ? people[i][1] + '  ' + people[i][2]
                                  : kind === 2
                                    ? '♙ ' + (i % 2 ? 146 : 38) + '人'
                                    : people[i][0]}
                              </Text>
                            </View>
                            {kind < 4 && (
                              <Apply
                                id={(kind === 1 ? 'u' : kind === 2 ? 'g' : 'c') + i}
                                p={p}
                                label={kind === 1 ? '添加' : '加入'}
                              />
                            )}
                          </View>
                        ))}
                    </View>
                  );
                })}
              </>
            )}
          </ScrollView>
        </>
      )}
    </View>
  );
}
