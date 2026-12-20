import React from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CLOTH_THEME, ClothMessage, MessagesViewProps } from '../types';

function formatUnread(count: number): string {
  if (count > 99) {
    return '99+';
  }
  return String(count);
}

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return '?';
  }
  return trimmed.slice(0, 1).toUpperCase();
}

export function MessagesView(props: MessagesViewProps): React.JSX.Element {
  const { messages, onMarkRead } = props;

  const totalUnread = messages.reduce(
    (sum: number, item: ClothMessage) => sum + item.unread,
    0
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>消息</Text>
          <Text style={styles.headerSubtitle}>
            {totalUnread > 0
              ? `${totalUnread} 条未读会话消息`
              : '全部消息已读'}
          </Text>
        </View>
        <View style={styles.headerBadge}>
          <Text style={styles.headerBadgeText}>
            {totalUnread > 0 ? formatUnread(totalUnread) : '0'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>暂无消息</Text>
            <Text style={styles.emptyHint}>
              有新的互动或私信时，会出现在这里
            </Text>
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
                  styles.messageRow,
                  pressed ? styles.messageRowPressed : null,
                ]}
              >
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: item.avatarColor },
                  ]}
                >
                  <Text style={styles.avatarText}>
                    {getInitials(item.sender)}
                  </Text>
                </View>

                <View style={styles.rowBody}>
                  <View style={styles.rowTopLine}>
                    <Text
                      style={[
                        styles.senderName,
                        hasUnread ? styles.senderNameUnread : null,
                      ]}
                      numberOfLines={1}
                    >
                      {item.sender}
                    </Text>
                    <Text style={styles.timeLabel}>{item.timeLabel}</Text>
                  </View>

                  <View style={styles.rowBottomLine}>
                    <Text
                      style={[
                        styles.preview,
                        hasUnread ? styles.previewUnread : null,
                      ]}
                      numberOfLines={1}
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

      <View style={styles.tabBar}>
        <View style={styles.tabItem}>
          <View style={styles.tabIconPlaceholder} />
          <Text style={styles.tabLabel}>动态</Text>
        </View>

        <View style={styles.tabItem}>
          <View style={styles.tabIconPlaceholderActive} />
          <Text style={styles.tabLabelActive}>消息</Text>
        </View>

        <View style={styles.tabItem}>
          <View style={styles.tabIconPlaceholder} />
          <Text style={styles.tabLabel}>我的</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: CLOTH_THEME.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: CLOTH_THEME.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: CLOTH_THEME.border,
  },
  headerTitleWrap: {
    flexDirection: 'column',
    flexShrink: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: CLOTH_THEME.text_primary,
    letterSpacing: 0.4,
  },
  headerSubtitle: {
    marginTop: 4,
    fontSize: 12,
    color: CLOTH_THEME.text_secondary,
  },
  headerBadge: {
    minWidth: 34,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: CLOTH_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: CLOTH_THEME.surface,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingVertical: 8,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: CLOTH_THEME.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: CLOTH_THEME.border,
  },
  messageRowPressed: {
    backgroundColor: CLOTH_THEME.background,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: CLOTH_THEME.surface,
  },
  rowBody: {
    flex: 1,
    marginLeft: 14,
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
    fontWeight: '600',
    color: CLOTH_THEME.text_primary,
  },
  senderNameUnread: {
    fontWeight: '700',
  },
  timeLabel: {
    marginLeft: 10,
    fontSize: 11,
    color: CLOTH_THEME.text_secondary,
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
  },
  previewUnread: {
    color: CLOTH_THEME.secondary,
  },
  unreadDot: {
    marginLeft: 10,
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: CLOTH_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDotText: {
    fontSize: 11,
    fontWeight: '700',
    color: CLOTH_THEME.surface,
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
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8,
    backgroundColor: CLOTH_THEME.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: CLOTH_THEME.border,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabIconPlaceholder: {
    width: 22,
    height: 22,
    borderRadius: 8,
    backgroundColor: CLOTH_THEME.border,
  },
  tabIconPlaceholderActive: {
    width: 22,
    height: 22,
    borderRadius: 8,
    backgroundColor: CLOTH_THEME.primary,
  },
  tabLabel: {
    marginTop: 4,
    fontSize: 11,
    color: CLOTH_THEME.text_secondary,
  },
  tabLabelActive: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '700',
    color: CLOTH_THEME.primary,
  },
});
