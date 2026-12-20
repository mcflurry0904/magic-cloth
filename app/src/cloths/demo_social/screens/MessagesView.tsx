import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CLOTH_THEME, type ClothMessage, type MessagesViewProps } from '../types';

const TOP_INSET = Platform.OS === 'android' ? Math.max(StatusBar.currentHeight ?? 0, 32) : 12;

function formatUnread(count: number): string {
  return count > 99 ? '99+' : String(count);
}

export function MessagesView(props: MessagesViewProps): React.JSX.Element {
  const { messages, onMarkRead } = props;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>消息</Text>
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>暂无消息</Text>
            <Text style={styles.emptyHint}>有新的互动或私信时，会出现在这里</Text>
          </View>
        ) : (
          messages.map((item: ClothMessage) => {
            const hasUnread = item.unread > 0;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`会话 ${item.sender}`}
                onPress={() => onMarkRead(item.id)}
                style={({ pressed }) => [
                  styles.messageCard,
                  pressed ? styles.messageCardPressed : null,
                ]}
              >
                <View style={[styles.avatar, { backgroundColor: item.avatarColor }]} />

                <View style={styles.rowBody}>
                  <View style={styles.rowTopLine}>
                    <Text style={styles.senderName} numberOfLines={1}>
                      {item.sender}
                    </Text>
                    <Text style={styles.timeLabel}>{item.timeLabel}</Text>
                  </View>

                  <View style={styles.rowBottomLine}>
                    <Text
                      style={styles.preview}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {item.preview}
                    </Text>
                    {hasUnread ? (
                      <View style={styles.unreadDot}>
                        <Text style={styles.unreadDotText}>
                          {formatUnread(item.unread)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CLOTH_THEME.background,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: TOP_INSET + 10,
    paddingBottom: 12,
    backgroundColor: CLOTH_THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: CLOTH_THEME.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: CLOTH_THEME.text_primary,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 10,
  },
  messageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: CLOTH_THEME.surface,
  },
  messageCardPressed: {
    opacity: 0.78,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  rowBody: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  rowTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  senderName: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    color: CLOTH_THEME.text_primary,
  },
  timeLabel: {
    marginLeft: 8,
    fontSize: 11,
    color: '#9CA3AF',
  },
  rowBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  preview: {
    flex: 1,
    fontSize: 13,
    color: CLOTH_THEME.text_secondary,
    marginRight: 10,
  },
  unreadDot: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: CLOTH_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDotText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: CLOTH_THEME.text_primary,
  },
  emptyHint: {
    marginTop: 8,
    fontSize: 13,
    color: CLOTH_THEME.text_secondary,
    textAlign: 'center',
  },
});
