import React from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CLOTH_THEME, type ClothPost, type FeedViewProps } from '../types';

const ALL_FILTER = '全部';

interface FeedTabItem {
  key: string;
  label: string;
  glyph: string;
}

const FEED_TABS: ReadonlyArray<FeedTabItem> = [
  { key: 'feed', label: '首页', glyph: '⌂' },
  { key: 'messages', label: '消息', glyph: '✉' },
  { key: 'profile', label: '我的', glyph: '☺' },
];

export function FeedView(props: FeedViewProps): React.JSX.Element {
  const { posts, refreshing, onRefresh, onSelectPost, onToggleLike } = props;
  const [filter, setFilter] = React.useState<string>(ALL_FILTER);

  const filters = React.useMemo<string[]>(() => {
    const tags: string[] = [ALL_FILTER];
    for (const post of posts) {
      if (!tags.includes(post.tag)) {
        tags.push(post.tag);
      }
    }
    return tags;
  }, [posts]);

  const activeFilter: string = filters.includes(filter) ? filter : ALL_FILTER;

  const visiblePosts = React.useMemo<ClothPost[]>(() => {
    if (activeFilter === ALL_FILTER) {
      return posts;
    }
    return posts.filter((post) => post.tag === activeFilter);
  }, [posts, activeFilter]);

  const renderPost = ({ item }: { item: ClothPost }): React.JSX.Element => {
    const avatarLetter: string = item.author.length > 0 ? item.author.slice(0, 1) : '?';
    const likeLabel: string = item.liked ? '取消点赞' : '点赞';

    return (
      <View style={styles.card}>
        <Pressable
          onPress={() => onSelectPost(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`查看 ${item.title}`}
          style={({ pressed }) => [styles.cardMain, pressed ? styles.pressed : null]}
        >
          <View style={styles.authorRow}>
            <View style={[styles.avatar, { backgroundColor: item.avatarColor }]}>
              <Text style={styles.avatarText}>{avatarLetter}</Text>
            </View>
            <View style={styles.authorMeta}>
              <Text style={styles.authorName}>{item.author}</Text>
              <Text style={styles.tagText}>{item.tag}</Text>
            </View>
          </View>

          <View style={[styles.cover, { backgroundColor: item.coverColor }]}>
            <Text style={styles.coverTitle} numberOfLines={2}>
              {item.title}
            </Text>
          </View>

          <Text style={styles.excerpt} numberOfLines={3}>
            {item.excerpt}
          </Text>
        </Pressable>

        <View style={styles.cardFooter}>
          <Pressable
            onPress={() => onToggleLike(item.id)}
            accessibilityRole="button"
            accessibilityLabel={likeLabel}
            style={({ pressed }) => [styles.likeButton, pressed ? styles.pressed : null]}
          >
            <Text style={[styles.likeGlyph, item.liked ? styles.liked : null]}>
              {item.liked ? '♥' : '♡'}
            </Text>
            <Text style={styles.likeCount}>{item.likes}</Text>
          </Pressable>

          <Text style={styles.commentCount}>{`${item.commentsCount} 条评论`}</Text>
        </View>
      </View>
    );
  };

  const renderFilters = (): React.JSX.Element => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filterRow}
    >
      {filters.map((tag) => {
        const selected: boolean = tag === activeFilter;
        return (
          <Pressable
            key={tag}
            onPress={() => setFilter(tag)}
            accessibilityRole="button"
            accessibilityLabel={`筛选 ${tag}`}
            style={({ pressed }) => [
              styles.filterChip,
              selected ? styles.filterChipActive : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={[styles.filterText, selected ? styles.filterTextActive : null]}>
              {tag}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      {renderFilters()}

      <FlatList
        data={visiblePosts}
        keyExtractor={(item) => item.id}
        renderItem={renderPost}
        contentContainerStyle={
          visiblePosts.length === 0 ? styles.emptyContainer : styles.listContent
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={CLOTH_THEME.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>暂无内容</Text>
            <Text style={styles.emptySubtitle}>下拉刷新或切换分类试试</Text>
          </View>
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
  filterRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: CLOTH_THEME.surface,
    borderWidth: 1,
    borderColor: CLOTH_THEME.border,
  },
  filterChipActive: {
    backgroundColor: CLOTH_THEME.primary,
    borderColor: CLOTH_THEME.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: CLOTH_THEME.text_secondary,
  },
  filterTextActive: {
    color: CLOTH_THEME.surface,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 14,
  },
  emptyContainer: {
    flexGrow: 1,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: CLOTH_THEME.text_primary,
  },
  emptySubtitle: {
    marginTop: 8,
    fontSize: 13,
    color: CLOTH_THEME.text_secondary,
  },
  card: {
    backgroundColor: CLOTH_THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CLOTH_THEME.border,
    overflow: 'hidden',
  },
  cardMain: {
    padding: 14,
  },
  pressed: {
    opacity: 0.7,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: CLOTH_THEME.surface,
  },
  authorMeta: {
    flex: 1,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '700',
    color: CLOTH_THEME.text_primary,
  },
  tagText: {
    marginTop: 2,
    fontSize: 11,
    color: CLOTH_THEME.text_secondary,
  },
  cover: {
    height: 120,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  coverTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: CLOTH_THEME.surface,
    textAlign: 'center',
  },
  excerpt: {
    fontSize: 13,
    lineHeight: 19,
    color: CLOTH_THEME.text_secondary,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: CLOTH_THEME.border,
  },
  likeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  likeGlyph: {
    fontSize: 16,
    color: CLOTH_THEME.text_secondary,
  },
  liked: {
    color: CLOTH_THEME.primary,
  },
  likeCount: {
    fontSize: 13,
    fontWeight: '600',
    color: CLOTH_THEME.text_secondary,
  },
  commentCount: {
    fontSize: 12,
    color: CLOTH_THEME.text_secondary,
  },
});
