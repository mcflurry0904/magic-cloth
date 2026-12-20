import React from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CLOTH_THEME, type ClothPost, type FeedViewProps } from '../types';

const TOP_INSET = Platform.OS === 'android' ? Math.max(StatusBar.currentHeight ?? 0, 32) : 12;

type TopChannel = 'follow' | 'discover' | 'local';

const CHANNELS: ReadonlyArray<{ key: TopChannel; label: string }> = [
  { key: 'follow', label: '关注' },
  { key: 'discover', label: '发现' },
  { key: 'local', label: '同城' },
];

export function FeedView(props: FeedViewProps): React.JSX.Element {
  const { posts, refreshing, onRefresh, onSelectPost, onToggleLike } = props;
  const [channel, setChannel] = React.useState<TopChannel>('discover');

  const visiblePosts = React.useMemo<ClothPost[]>(() => {
    if (channel === 'discover') {
      return posts;
    }
    if (channel === 'follow') {
      return posts.slice(0, 2);
    }
    return posts.slice(1);
  }, [posts, channel]);

  const renderPost = ({ item }: { item: ClothPost }): React.JSX.Element => {
    return (
      <View style={styles.card}>
        <Pressable
          onPress={() => onSelectPost(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`查看 ${item.title}`}
          style={({ pressed }) => [pressed ? styles.pressed : null]}
        >
          <View style={[styles.cover, { backgroundColor: item.coverColor }]}>
            <View style={styles.coverArtworkRow}>
              <View style={styles.coverCircle} />
              <View style={styles.coverBars}>
                <View style={styles.coverBarLong} />
                <View style={styles.coverBarShort} />
              </View>
            </View>
            <View style={styles.tagPill}>
              <Text style={styles.tagPillText}>{item.tag}</Text>
            </View>
          </View>

          <View style={styles.cardBody}>
            <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
              {item.title}
            </Text>
            <Text style={styles.excerpt} numberOfLines={2} ellipsizeMode="tail">
              {item.excerpt}
            </Text>
          </View>
        </Pressable>

        <View style={styles.cardFooter}>
          <View style={styles.authorRow}>
            <View style={[styles.avatar, { backgroundColor: item.avatarColor }]} />
            <Text style={styles.authorName} numberOfLines={1}>
              {item.author}
            </Text>
          </View>

          <Pressable
            onPress={() => onToggleLike(item.id)}
            accessibilityRole="button"
            accessibilityLabel={item.liked ? '取消点赞' : '点赞'}
            style={({ pressed }) => [
              styles.likePill,
              item.liked ? styles.likePillActive : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={[styles.likeText, item.liked ? styles.likedText : null]}>
              {item.liked ? '♥' : '♡'} {item.likes}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        {CHANNELS.map((item) => {
          const active = item.key === channel;
          return (
            <Pressable
              key={item.key}
              onPress={() => setChannel(item.key)}
              style={styles.channelBtn}
            >
              <Text style={[styles.channelText, active ? styles.channelTextActive : null]}>
                {item.label}
              </Text>
              <View
                style={[styles.channelIndicator, active ? styles.channelIndicatorActive : null]}
              />
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={visiblePosts}
        keyExtractor={(item) => item.id}
        renderItem={renderPost}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={CLOTH_THEME.primary}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CLOTH_THEME.background,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: 32,
    paddingTop: TOP_INSET + 10,
    paddingBottom: 8,
    backgroundColor: CLOTH_THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: CLOTH_THEME.border,
  },
  channelBtn: {
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  channelText: {
    fontSize: 16,
    fontWeight: '500',
    color: CLOTH_THEME.text_secondary,
    marginBottom: 6,
  },
  channelTextActive: {
    fontSize: 18,
    fontWeight: '800',
    color: CLOTH_THEME.text_primary,
  },
  channelIndicator: {
    width: 28,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  channelIndicatorActive: {
    backgroundColor: CLOTH_THEME.primary,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 14,
  },
  card: {
    backgroundColor: CLOTH_THEME.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: CLOTH_THEME.border,
  },
  pressed: {
    opacity: 0.78,
  },
  cover: {
    height: 126,
    borderRadius: 12,
    padding: 12,
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  coverArtworkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  coverCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
  },
  coverBars: {
    flex: 1,
    gap: 8,
  },
  coverBarLong: {
    height: 18,
    width: '92%',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  coverBarShort: {
    height: 14,
    width: '68%',
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  tagPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: CLOTH_THEME.text_primary,
  },
  cardBody: {
    paddingHorizontal: 2,
    marginBottom: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: CLOTH_THEME.text_primary,
    marginBottom: 4,
  },
  excerpt: {
    fontSize: 12,
    lineHeight: 18,
    color: CLOTH_THEME.text_secondary,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  avatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  authorName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  likePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  likePillActive: {
    backgroundColor: '#FFF1F2',
  },
  likeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
  },
  likedText: {
    color: CLOTH_THEME.primary,
  },
});
