import React, { useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Icon } from '../Icon';
import { send, session, stickerSets } from '../model';
import type { ChatViewProps } from '../types';
import { Avatar, Back, blue, center, flex, ink, line, muted, paper, row, useTop } from '../ui';

const initial = [
  { person: 0, sticker: '🐇' },
  { person: 0, sticker: '🐇' },
  { person: 0, sticker: '🐇' },
  { person: 0, text: '我把上周画的海边日落做成了明信片，等周末带给大家。' },
  { person: 1, text: '想看看新画的那一张！', time: '星期五 21:42' },
  { person: 0, text: '好呀！' },
  { person: 1, sticker: '🐇' },
];

function Sticker({ face, index = 0, small = false }: { face: string; index?: number; small?: boolean }) {
  const size = small ? 58 : 76;
  return (
    <View style={[center, { width: size + 4, height: size + 4 }]}>
      <Text
        style={{
          fontSize: size * 0.82,
          includeFontPadding: false,
          transform: [{ rotate: (index % 2 ? 8 : -7) + 'deg' }],
        }}
      >
        {face}
      </Text>
      <Text style={{ fontSize: size * 0.31, position: 'absolute', top: 0, right: 0 }}>
        {['✨', '🍓', '🌈', '⭐', '🎉'][index % 5]}
      </Text>
      <Text
        style={{
          position: 'absolute',
          bottom: 0,
          fontSize: size * 0.18,
          color: '#353842',
          backgroundColor: '#FFF8E3',
          borderRadius: 5,
          fontWeight: '800',
          paddingHorizontal: 4,
        }}
      >
        {['收到啦', '出发', '好耶', '在呢', '抱抱'][index % 5]}
      </Text>
    </View>
  );
}

function Bubble({
  person,
  text,
  sticker,
  stickerIndex,
  time,
}: {
  person: number;
  text?: string;
  sticker?: string;
  stickerIndex?: number;
  time?: string;
}) {
  const me = person === 2;
  return (
    <View>
      {time && (
        <Text style={{ marginVertical: 14, fontSize: 12, textAlign: 'center', color: muted }}>
          {time}
        </Text>
      )}
      <View
        style={{
          flexDirection: me ? 'row-reverse' : 'row',
          paddingHorizontal: 13,
          gap: 8,
          marginBottom: 18,
        }}
      >
        <Avatar index={[13, 12, 11][person]} size={40} />
        <View style={{ maxWidth: '78%', alignItems: me ? 'flex-end' : 'flex-start', gap: 9 }}>
          <View style={[row, { gap: 5 }]}>
            <Text
              style={{
                fontSize: 10,
                color: 'white',
                backgroundColor: person === 0 ? '#83BFB2' : '#43CDB6',
                paddingHorizontal: 5,
                borderRadius: 4,
              }}
            >
              LV{[65, 81, 100][person]} {['绘画家', '收藏家', '手帐家'][person]}
            </Text>
            <Text style={{ fontSize: 12, color: '#83858B' }}>
              {['蓝鲸月报  ✉️ ✉️ ✉️', '栗子茶  🧸 🧸 🧸', '小满汽水 🌻'][person]}
            </Text>
          </View>
          {sticker ? (
            <Sticker face={sticker} index={stickerIndex ?? person} />
          ) : (
            <View
              style={{
                backgroundColor: me ? blue : person === 0 ? '#74D765' : 'white',
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: person === 0 ? 4 : 12,
                borderWidth: person === 0 ? 1 : 0,
                borderColor: '#285133',
              }}
            >
              <Text style={{ fontSize: 17, lineHeight: 22, color: me ? 'white' : ink }}>{text}</Text>
              {person === 0 && (
                <Text style={{ position: 'absolute', left: -11, bottom: -6, fontSize: 20 }}>🌱</Text>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

export function ChatView(p: ChatViewProps) {
  const { sent } = session(p.shared);
  const [draft, setDraft] = useState('');
  const [pack, setPack] = useState(0);
  const [hint, setHint] = useState('');
  const bubbles: React.ComponentProps<typeof Bubble>[] = [
    ...initial,
    ...sent.map((item) => ({
      person: 2,
      text: item.text,
      time: item.time,
      sticker: item.sticker ? item.text : undefined,
      stickerIndex: item.stickerIndex,
    })),
  ].reverse();
  const list = useRef<FlatList<React.ComponentProps<typeof Bubble>>>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const drawer = p.overlay === 'drawer';
  const top = useTop();
  React.useEffect(() => {
    if (sent.length) list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [sent.length]);
  function post(text: string, sticker = false, stickerIndex = 0) {
    if (!text.trim()) return;
    p.update((values) => send(session(values), text, sticker, stickerIndex));
    if (!sticker) setDraft('');
  }
  function toggle() {
    if (drawer) {
      p.show(null);
      input.current?.focus();
    } else {
      Keyboard.dismiss();
      p.show('drawer');
    }
  }
  return (
    <KeyboardAvoidingView style={flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View
        style={[
          row,
          { paddingTop: top, paddingBottom: 5, borderBottomWidth: 0.5, borderColor: '#D7D7DA' },
        ]}
      >
        <Back
          onPress={() => {
            Keyboard.dismiss();
            if (drawer) p.show(null);
            p.back();
          }}
        />
        <Text numberOfLines={1} style={[flex, { fontSize: 17, color: ink, fontWeight: '500' }]}>
          {p.data.messages[0].sender}(72)
        </Text>
        <Pressable
          accessibilityLabel="群聊菜单"
          onPress={() => p.show('popover')}
          style={[center, { width: 51, height: 48 }]}
        >
          <Icon name="menu" />
        </Pressable>
      </View>
      <FlatList
        ref={list}
        inverted
        data={bubbles}
        keyExtractor={(_, index) => String(bubbles.length - index)}
        renderItem={({ item }) => <Bubble {...item} />}
        style={flex}
        contentContainerStyle={{ paddingTop: 6 }}
        keyboardShouldPersistTaps="handled"
        onTouchStart={() => {
          Keyboard.dismiss();
          if (drawer) p.show(null);
          setHint('');
        }}
        showsVerticalScrollIndicator={false}
      />
      {(drawer || hint) && (
        <Pressable
          onPress={() => setHint('')}
          style={{
            position: 'absolute',
            top: top + 48,
            alignSelf: 'center',
            backgroundColor: 'white',
            borderRadius: 23,
            paddingHorizontal: 18,
            paddingVertical: 8,
            elevation: 2,
          }}
        >
          <Text style={{ color: ink, fontSize: 13 }}>{hint || '🐧  栗子茶 上线了  ›'}</Text>
        </Pressable>
      )}
      <View style={{ backgroundColor: '#F5F5F7', paddingTop: 10, paddingBottom: drawer ? 0 : 8 }}>
        <View style={[row, { marginHorizontal: 16, gap: 8 }]}>
          <TextInput
            ref={input}
            accessibilityLabel="消息输入框"
            style={[
              flex,
              {
                height: 41,
                borderRadius: 9,
                backgroundColor: paper,
                fontSize: 17,
                paddingHorizontal: 12,
                paddingVertical: 0,
                color: ink,
              },
            ]}
            value={draft}
            onChangeText={setDraft}
            returnKeyType="send"
            submitBehavior="submit"
            onFocus={() => p.show(null)}
            onSubmitEditing={() => post(draft)}
          />
          {draft.trim() !== '' && (
            <Pressable
              onPress={() => post(draft)}
              style={{ backgroundColor: blue, padding: 10, borderRadius: 8 }}
            >
              <Text style={{ color: 'white' }}>发送</Text>
            </Pressable>
          )}
        </View>
        <View style={[row, { height: 51, paddingHorizontal: 13 }]}>
          {['mic', 'photo', 'camera', 'live', 'smile', 'more'].map((icon, i) => (
            <Pressable
              key={icon}
              accessibilityLabel={['语音', '相册', '拍照', '互动', '表情', '更多'][i]}
              onPress={() =>
                i === 4 ? toggle() : setHint(['语音', '相册', '拍照', '互动', '', '更多工具'][i])
              }
              style={[center, flex, { height: 48 }]}
            >
              <Icon name={icon} size={25} color={drawer && i === 4 ? blue : ink} />
            </Pressable>
          ))}
        </View>
        {drawer && (
          <View style={{ height: 250, backgroundColor: '#F7F7F8' }}>
            <ScrollView
              key={pack}
              contentContainerStyle={{ paddingHorizontal: 10, flexDirection: 'row', flexWrap: 'wrap' }}
            >
              {pack === 0 && (
                <Text style={{ width: '100%', padding: 7, color: muted, fontSize: 13 }}>最近使用</Text>
              )}
              {stickerSets[pack].map((face, i) => (
                <Pressable
                  key={i}
                  accessibilityLabel={'发送表情' + i}
                  onPress={() => post(face, true, i)}
                  style={[center, { width: pack ? '20%' : '12.5%', height: pack ? 75 : 50 }]}
                >
                  {pack ? (
                    <Sticker small face={face} index={i} />
                  ) : (
                    <Text style={{ fontSize: 32 }}>{face}</Text>
                  )}
                </Pressable>
              ))}
            </ScrollView>
            <View
              style={[row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: line, height: 48 }]}
            >
              {['☺', '🐥', '♡', '🐶', '🌸'].map((v, i) => (
                <Pressable
                  key={v}
                  accessibilityLabel={['最近', '萌鸟', '收藏', '伙伴', '自然'][i]}
                  onPress={() => setPack(i)}
                  style={[center, flex]}
                >
                  <Text
                    style={{
                      fontSize: 23,
                      color: pack === i ? blue : ink,
                      borderRadius: 8,
                      backgroundColor: pack === i ? '#E1ECFB' : 'transparent',
                      paddingHorizontal: 10,
                    }}
                  >
                    {v}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>
      {p.overlay === 'popover' && (
        <Pressable
          onPress={() => p.show(null)}
          style={[StyleSheet.absoluteFill, { backgroundColor: '#17171744' }]}
        >
          <View
            style={{
              alignSelf: 'flex-end',
              padding: 16,
              marginTop: top + 50,
              marginRight: 15,
              backgroundColor: paper,
              borderRadius: 14,
              gap: 16,
            }}
          >
            <Text>群聊成员 (72)</Text>
            <Text>查找聊天记录</Text>
            <Text>消息免打扰</Text>
          </View>
        </Pressable>
      )}
    </KeyboardAvoidingView>
  );
}
